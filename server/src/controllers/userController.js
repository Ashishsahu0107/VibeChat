import User from "../model/user.model.js";
import cloudinary from "../config/cloudinary.js";
import bcrypt from "bcryptjs";
import Chat from "../model/chat.model.js";
import Message from "../model/message.model.js";

// ── Get Users for Sidebar / Search ────────────────────────────────────────────
export const getUsersForSidebar = async (req, res) => {
  try {
    const { search } = req.query;

    const keyword = search
      ? {
          $or: [
            { fullName: { $regex: search, $options: "i" } },
            { email: { $regex: search, $options: "i" } },
          ],
        }
      : {};

    const currentUser = await User.findById(req.user._id)
      .select("blockedUsers")
      .lean();
    const blockedIds = currentUser?.blockedUsers || [];

    const users = await User.find(keyword)
      .find({
        _id: { $ne: req.user._id, $nin: blockedIds },
      })
      .select("fullName email profilePic isOnline about")
      .limit(50)
      .lean();

    res.status(200).json(users);
  } catch (error) {
    console.error("Error in getUsersForSidebar:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

// ── Update Profile ─────────────────────────────────────────────────────────────
export const updateProfile = async (req, res) => {
  try {
    const { fullName, phone, about, settings } = req.body;
    if (fullName !== undefined && (typeof fullName !== "string" || fullName.trim().length < 2 || fullName.length > 100)) {
      return res.status(400).json({ error: "Full name must be between 2 and 100 characters" });
    }
    if (phone !== undefined && (typeof phone !== "string" || phone.length > 30)) {
      return res.status(400).json({ error: "Phone number is invalid" });
    }
    if (about !== undefined && (typeof about !== "string" || about.length > 500)) {
      return res.status(400).json({ error: "About text must not exceed 500 characters" });
    }
    if (settings?.theme !== undefined && !["light", "dark"].includes(settings.theme)) {
      return res.status(400).json({ error: "Invalid theme" });
    }
    for (const key of ["notifications", "readReceipts", "lastSeenVisible"]) {
      if (settings?.[key] !== undefined && typeof settings[key] !== "boolean") {
        return res.status(400).json({ error: `Invalid ${key} setting` });
      }
    }

    let updateFields = {};
    if (fullName !== undefined) updateFields.fullName = fullName;
    if (phone !== undefined) updateFields.phone = phone;
    if (about !== undefined) updateFields.about = about;

    if (settings) {
      if (settings.theme !== undefined)
        updateFields["settings.theme"] = settings.theme;
      if (settings.notifications !== undefined)
        updateFields["settings.notifications"] = settings.notifications;
      if (settings.readReceipts !== undefined)
        updateFields["settings.readReceipts"] = settings.readReceipts;
      if (settings.lastSeenVisible !== undefined)
        updateFields["settings.lastSeenVisible"] = settings.lastSeenVisible;
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updateFields },
      { new: true },
    )
      .select("-password")
      .lean();

    res.status(200).json(updatedUser);
  } catch (error) {
    console.error("Error in updateProfile:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

// ── Change Password ────────────────────────────────────────────────────────────
export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: "Both passwords required" });
    }
    if (
      typeof newPassword !== "string" ||
      newPassword.length < 8 ||
      !/[a-z]/.test(newPassword) ||
      !/[A-Z]/.test(newPassword) ||
      !/\d/.test(newPassword)
    ) {
      return res
        .status(400)
        .json({ error: "Password must be at least 8 characters and include uppercase, lowercase, and a number" });
    }

    const user = await User.findById(req.user._id);
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ error: "Current password is incorrect" });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    res.status(200).json({ message: "Password changed successfully" });
  } catch (error) {
    console.error("Error in changePassword:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

// ── Upload Profile Image ───────────────────────────────────────────────────────
export const uploadProfileImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No image file provided" });
    }
    if (!req.file.mimetype?.startsWith("image/")) {
      return res.status(400).json({ error: "Only image files are allowed" });
    }

    if (req.file.size > 10 * 1024 * 1024) {
      return res.status(400).json({ error: "Image size must not exceed 10 MB" });
    }

    const b64 = Buffer.from(req.file.buffer).toString("base64");
    const dataURI = `data:${req.file.mimetype};base64,${b64}`;

    const uploadResponse = await cloudinary.uploader.upload(dataURI, {
      folder: "vibechat_profiles",
      transformation: [
        { width: 400, height: 400, crop: "fill", gravity: "face", quality: "auto", fetch_format: "auto" },
      ],
    });

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { profilePic: uploadResponse.secure_url },
      { new: true },
    )
      .select("-password")
      .lean();

    res.status(200).json(updatedUser);
  } catch (error) {
    console.error("Error in uploadProfileImage:", error.message);
    res.status(500).json({ error: error.message || "Internal server error" });
  }
};

// ── Block User ─────────────────────────────────────────────────────────────────
export const blockUser = async (req, res) => {
  try {
    const { userId } = req.params;
    if (userId === req.user._id.toString()) {
      return res.status(400).json({ error: "Cannot block yourself" });
    }
    const target = await User.findById(userId).select("_id").lean();
    if (!target) return res.status(404).json({ error: "User not found" });

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $addToSet: { blockedUsers: userId } },
      { new: true },
    )
      .select("-password")
      .lean();

    res.status(200).json(user);
  } catch (error) {
    console.error("Error in blockUser:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

// ── Unblock User ───────────────────────────────────────────────────────────────
export const unblockUser = async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $pull: { blockedUsers: userId } },
      { new: true },
    )
      .select("-password")
      .lean();

    res.status(200).json(user);
  } catch (error) {
    console.error("Error in unblockUser:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

// ── Global Search ──────────────────────────────────────────────────────────────
export const globalSearch = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.trim().length < 1) {
      return res.status(400).json({ error: "Query required" });
    }

    const cleanQuery = q.trim().slice(0, 100);
    const escapedQuery = cleanQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = { $regex: escapedQuery, $options: "i" };

    // Run user search and chat ID lookup in parallel
    const [users, userChatIds] = await Promise.all([
      User.find({
        _id: { $ne: req.user._id },
        $or: [{ fullName: regex }, { email: regex }],
      })
        .select("fullName email profilePic isOnline about")
        .limit(10)
        .lean(),
      Chat.find({ users: req.user._id }).distinct("_id"),
    ]);

    // Search messages within user's chats
    const messages = await Message.find({
      chatId: { $in: userChatIds },
      content: regex,
      deletedFor: { $ne: req.user._id },
      isDeleted: { $ne: true },
    })
      .populate("sender", "fullName profilePic")
      .populate("chatId", "isGroupChat groupName users")
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    res.status(200).json({ users, messages });
  } catch (error) {
    console.error("Error in globalSearch:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

// ── Get User Profile by ID ─────────────────────────────────────────────────────
export const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.userId)
      .select("-password -blockedUsers")
      .lean();
    if (!user) return res.status(404).json({ error: "User not found" });
    res.status(200).json(user);
  } catch (error) {
    console.error("Error in getUserById:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};
