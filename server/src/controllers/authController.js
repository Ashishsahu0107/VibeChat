import crypto from "crypto";
import User from "../model/user.model.js";
import PendingUser from "../model/pendingUser.model.js";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import generateToken from "../utils/generateToken.js";
import {
  sendResetPasswordEmail,
  sendRegistrationOtpEmail,
} from "../utils/sendEmail.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isStrongPassword = (password) =>
  typeof password === "string" &&
  password.length >= 8 &&
  /[a-z]/.test(password) &&
  /[A-Z]/.test(password) &&
  /\d/.test(password);

const isDatabaseUnavailable = () => mongoose.connection.readyState !== 1;

const formatEmailError = (mailError) => {
  if (!mailError)
    return "Failed to send verification email. Please try again later.";
  const msg = mailError.message || String(mailError);
  return msg;
};

/**
 * Step 1: Validate registration info, check for existing user,
 * generate 6-digit OTP, store in PendingUser (5 min TTL), and email via EmailJS.
 */
export const sendRegisterOtp = async (req, res) => {
  try {
    let { fullName, email, password, phone } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({ error: "Please fill all required fields" });
    }

    const cleanName = typeof fullName === "string" ? fullName.trim() : "";
    if (!cleanName || cleanName.length < 2) {
      return res
        .status(400)
        .json({ error: "Full name must be at least 2 characters long" });
    }

    const cleanEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      return res
        .status(400)
        .json({ error: "Please provide a valid email address" });
    }

    if (!isStrongPassword(password)) {
      return res
        .status(400)
        .json({ error: "Password must be at least 8 characters and include uppercase, lowercase, and a number" });
    }

    // 1. Check if user already exists in permanent User collection
    const existingUser = await User.exists({ email: cleanEmail });
    if (existingUser) {
      return res.status(200).json({
        message:
          "If this email is available, a verification code will be sent.",
      });
    }

    // 2. Check 60-second cooldown on existing PendingUser
    const existingPending = await PendingUser.findOne({ email: cleanEmail });
    if (existingPending && existingPending.lastOtpSentAt) {
      const elapsedMs =
        Date.now() - new Date(existingPending.lastOtpSentAt).getTime();
      if (elapsedMs < 60000) {
        const waitSec = Math.ceil((60000 - elapsedMs) / 1000);
        return res.status(429).json({
          error: `Please wait ${waitSec}s before requesting a new verification code.`,
          waitSeconds: waitSec,
        });
      }
    }

    // 3. Generate secure 6-digit numeric OTP
    const otp = crypto.randomInt(100000, 1000000).toString();

    // 4. Securely hash password and OTP with bcrypt in parallel for maximum speed
    const [hashedPassword, hashedOtp] = await Promise.all([
      bcrypt.hash(password, 10),
      bcrypt.hash(otp, 10),
    ]);

    // 5. Expiration time: 5 minutes from now
    const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);

    // 6. Upsert into PendingUser collection (MongoDB TTL will auto-purge after 5 min)
    await PendingUser.findOneAndUpdate(
      { email: cleanEmail },
      {
        fullName: cleanName,
        email: cleanEmail,
        password: hashedPassword,
        otp: hashedOtp,
        otpExpiresAt,
        lastOtpSentAt: new Date(),
        createdAt: new Date(), // Reset TTL timestamp
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    );

    // 7. Send email via EmailJS
    try {
      await sendRegistrationOtpEmail(cleanEmail, otp, cleanName);
    } catch (mailError) {
      console.error("sendRegistrationOtpEmail error:", mailError.message);
      await PendingUser.deleteOne({ email: cleanEmail });
      return res.status(502).json({
        error:
          "Failed to send verification email. Please check email service configuration and try again.",
      });
    }

    return res.status(200).json({
      message: "OTP sent successfully to your email.",
      email: cleanEmail,
      expiresIn: 300, // 5 minutes
      resendCooldown: 60, // 60 seconds
    });
  } catch (error) {
    console.error("Error in sendRegisterOtp controller:", error.message);
    res.status(isDatabaseUnavailable() ? 503 : 500).json({
      error: isDatabaseUnavailable()
        ? "Database temporarily unavailable. Please try again."
        : "Internal Server Error",
    });
  }
};

/**
 * Step 2: Verify the 6-digit OTP, create permanent MongoDB User document,
 * remove PendingUser, generate JWT, and return authenticated session.
 */
export const verifyRegisterOtp = async (req, res) => {
  try {
    let { email, otp } = req.body;

    if (!email || !otp) {
      return res
        .status(400)
        .json({ error: "Email and verification code are required" });
    }

    const cleanEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";
    const cleanOtp = typeof otp === "string" ? otp.trim() : String(otp).trim();

    if (cleanOtp.length !== 6 || !/^\d{6}$/.test(cleanOtp)) {
      return res
        .status(400)
        .json({ error: "Please enter a valid 6-digit numeric verification code" });
    }

    // 1. Find the pending registration
    const pending = await PendingUser.findOne({ email: cleanEmail });

    if (!pending) {
      // Check if user is already verified and exists in User
      const alreadyRegistered = await User.exists({ email: cleanEmail });
      if (alreadyRegistered) {
        return res.status(400).json({
          error: "This email is already registered and verified. Please sign in.",
        });
      }
      return res.status(400).json({
        error:
          "Verification code expired or not found. Please request a new code.",
      });
    }

    // 2. Check if OTP has expired (5-minute window)
    if (new Date() > new Date(pending.otpExpiresAt)) {
      await PendingUser.deleteOne({ email: cleanEmail });
      return res.status(400).json({
        error:
          "Verification code has expired (5 minute limit). Please request a new code.",
      });
    }

    // Rate limiting: Maximum 5 verification attempts allowed per OTP
    if ((pending.attempts || 0) >= 5) {
      await PendingUser.deleteOne({ email: cleanEmail });
      return res.status(429).json({
        error: "Too many failed attempts. This verification code has been invalidated. Please request a new code.",
      });
    }

    // 3. Verify OTP against bcrypt hash
    const isOtpValid = await bcrypt.compare(cleanOtp, pending.otp);
    if (!isOtpValid) {
      const updatedAttempts = (pending.attempts || 0) + 1;
      await PendingUser.updateOne({ email: cleanEmail }, { $inc: { attempts: 1 } });
      const remaining = 5 - updatedAttempts;

      if (remaining <= 0) {
        await PendingUser.deleteOne({ email: cleanEmail });
        return res.status(429).json({
          error: "Too many failed attempts. Please request a new verification code.",
        });
      }

      return res.status(400).json({
        error: `Invalid verification code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`,
      });
    }

    // 4. Double-check duplicate prevention before permanent user creation
    const existingUser = await User.exists({ email: cleanEmail });
    if (existingUser) {
      await PendingUser.deleteOne({ email: cleanEmail });
      return res.status(400).json({
        error: "An account with this email already exists. Please log in.",
      });
    }

    // 5. Create the permanent MongoDB User document
    const profilePic = `https://ui-avatars.com/api/?name=${encodeURIComponent(
      pending.fullName
    )}&background=0f172a&color=38bdf8`;

    const newUser = new User({
      fullName: pending.fullName,
      email: cleanEmail,
      password: pending.password, // Pre-hashed with bcrypt in Step 1
      profilePic,
    });

    await newUser.save();

    // 6. Delete the pending registration record
    await PendingUser.deleteOne({ email: cleanEmail });

    // 7. Issue JWT cookie and token
    const token = generateToken(newUser._id, res);

    return res.status(201).json({
      _id: newUser._id,
      fullName: newUser.fullName,
      email: newUser.email,
      profilePic: newUser.profilePic,
      phone: newUser.phone,
      about: newUser.about,
      settings: newUser.settings,
      token,
      message: "Account verified and created successfully! Welcome to VibeChat.",
    });
  } catch (error) {
    console.error("Error in verifyRegisterOtp controller:", error.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

/**
 * Resend OTP with strict 60-second cooldown timer
 */
export const resendRegisterOtp = async (req, res) => {
  try {
    let { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }

    const cleanEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    // 1. Locate pending registration
    const pending = await PendingUser.findOne({ email: cleanEmail });

    if (!pending) {
      const alreadyRegistered = await User.exists({ email: cleanEmail });
      if (alreadyRegistered) {
        return res.status(200).json({
          message: "If a pending registration exists, a verification code will be sent.",
        });
      }
      return res.status(200).json({
        message: "If a pending registration exists, a verification code will be sent.",
      });
    }

    // 2. Enforce 60-second cooldown timer
    const elapsedMs =
      Date.now() - new Date(pending.lastOtpSentAt).getTime();
    if (elapsedMs < 60000) {
      const waitSec = Math.ceil((60000 - elapsedMs) / 1000);
      return res.status(429).json({
        error: `Please wait ${waitSec}s before requesting a new verification code.`,
        waitSeconds: waitSec,
      });
    }

    // 3. Generate new 6-digit OTP
    const newOtp = crypto.randomInt(100000, 1000000).toString();

    // 4. Hash new OTP
    const salt = await bcrypt.genSalt(10);
    const hashedOtp = await bcrypt.hash(newOtp, salt);

    // 5. Update pending record, reset attempts counter, and refresh 5-minute expiry + TTL
    pending.otp = hashedOtp;
    pending.attempts = 0;
    pending.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
    pending.lastOtpSentAt = new Date();
    pending.createdAt = new Date(); // Reset 5-minute MongoDB TTL
    await pending.save();

    // 6. Send new OTP email via EmailJS
    try {
      await sendRegistrationOtpEmail(
        cleanEmail,
        newOtp,
        pending.fullName
      );
    } catch (mailError) {
      console.error("resendRegisterOtp email error:", mailError.message);
      return res.status(502).json({
        error: "Failed to resend verification email. Please try again.",
      });
    }

    return res.status(200).json({
      message: "OTP sent successfully to your email.",
      email: cleanEmail,
      expiresIn: 300,
      resendCooldown: 60,
    });
  } catch (error) {
    console.error("Error in resendRegisterOtp controller:", error.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

/**
 * Register wrapper for backward compatibility - delegates to sendRegisterOtp
 */
export const register = async (req, res) => {
  return sendRegisterOtp(req, res);
};

export const login = async (req, res) => {
  try {
    let { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Please fill all fields" });
    }

    email = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!email || !EMAIL_REGEX.test(email)) {
      return res
        .status(400)
        .json({ error: "Please provide a valid email address" });
    }

    const user = await User.findOne({ email }).lean();

    if (!user) {
      return res.status(400).json({ error: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({ error: "Invalid credentials" });
    }

    const token = generateToken(user._id, res);

    res.status(200).json({
      _id: user._id,
      fullName: user.fullName,
      email: user.email,
      profilePic: user.profilePic,
      phone: user.phone,
      about: user.about,
      settings: user.settings,
      token,
    });
  } catch (error) {
    console.error("Error in Login controller", error.message);
    res.status(isDatabaseUnavailable() ? 503 : 500).json({
      error: isDatabaseUnavailable()
        ? "Database temporarily unavailable. Please try again."
        : "Invalid credentials",
    });
  }
};

export const logout = (req, res) => {
  try {
    res.cookie("jwt", "", {
      maxAge: 0,
      httpOnly: true,
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });
    res.status(200).json({ message: "Logged out successfully" });
  } catch (error) {
    console.error("Error in Logout controller", error.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const checkAuth = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("-password").lean();
    if (!user) return res.status(401).json({ error: "User not found" });

    let token = req.cookies?.jwt;
    if (
      !token &&
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer ")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }
    if (!token) {
      token = generateToken(user._id, res);
    }

    res.status(200).json({ ...user, token });
  } catch (error) {
    console.error("Error in CheckAuth controller", error.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const GoogleUserLogin = async (req, res) => {
  try {
    let { email } = req.body;
    const googleUser = req.googleUser;
    const fullName = googleUser?.name || req.body.fullName;
    const profilePic = googleUser?.picture || req.body.profilePic;
    email = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }
    let user = await User.findOne({ email });

    if (!user) {
      user = new User({
        email,
        fullName: fullName || email.split("@")[0],
        profilePic:
          profilePic ||
          `https://ui-avatars.com/api/?name=${encodeURIComponent(
            fullName || "User"
          )}&background=0f172a&color=38bdf8`,
        password: "google-auth-no-password",
      });
      await user.save();
    }

    const token = generateToken(user._id, res);

    res.status(200).json({
      _id: user._id,
      fullName: user.fullName,
      email: user.email,
      profilePic: user.profilePic,
      phone: user.phone,
      about: user.about,
      settings: user.settings,
      token,
    });
  } catch (error) {
    console.error("Error in Google Login", error.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const forgotPassword = async (req, res) => {
  try {
    let { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: "Please enter your email address" });
    }

    email = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!EMAIL_REGEX.test(email)) {
      return res
        .status(400)
        .json({ error: "Please enter a valid email address" });
    }

    const cleanEmail = email.trim();
    const user = await User.findOne({
      $or: [
        { email: cleanEmail.toLowerCase() },
        {
          email: {
            $regex: new RegExp(
              `^${cleanEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
              "i"
            ),
          },
        },
      ],
    });
    if (!user) {
      return res.status(200).json({
        message:
          "If an account exists for this email, a password reset code has been sent.",
      });
    }

    // Generate 6 digit numeric OTP
    const otp = crypto.randomInt(100000, 1000000).toString();
    const hashedOtp = await bcrypt.hash(otp, 10);

    user.resetPasswordOtp = hashedOtp;
    user.resetPasswordExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    user.resetPasswordAttempts = 0;
    await user.save();

    try {
      await sendResetPasswordEmail(user.email, otp);
    } catch (mailError) {
      console.error("Error sending password reset email:", mailError.message);
      user.resetPasswordOtp = null;
      user.resetPasswordExpires = null;
      await user.save();
      return res.status(502).json({
        error: "Failed to send password reset email. Please try again.",
      });
    }

    res.status(200).json({
      message: "Password reset OTP has been sent to your email.",
      email: user.email,
    });
  } catch (error) {
    console.error("Error in forgotPassword controller:", error.message);
    res.status(isDatabaseUnavailable() ? 503 : 500).json({
      error: isDatabaseUnavailable()
        ? "Database temporarily unavailable. Please try again."
        : "Internal Server Error",
    });
  }
};

export const resetPassword = async (req, res) => {
  try {
    let { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      return res
        .status(400)
        .json({ error: "Email, OTP and new password are required" });
    }

    email = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!isStrongPassword(newPassword)) {
      return res.status(400).json({
        error:
          "Password must be at least 8 characters and include uppercase, lowercase, and a number",
      });
    }

    const cleanEmail = email.trim();
    const user = await User.findOne({
      $or: [
        { email: cleanEmail.toLowerCase() },
        {
          email: {
            $regex: new RegExp(
              `^${cleanEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
              "i"
            ),
          },
        },
      ],
    });
    if (!user) {
      return res.status(400).json({
        error: "Reset request is invalid or has expired.",
      });
    }

    if (!user.resetPasswordOtp || !user.resetPasswordExpires) {
      return res
        .status(400)
        .json({ error: "No password reset was requested or OTP has expired" });
    }

    if (new Date() > new Date(user.resetPasswordExpires)) {
      user.resetPasswordOtp = null;
      user.resetPasswordExpires = null;
      user.resetPasswordAttempts = 0;
      await user.save();
      return res
        .status(400)
        .json({ error: "OTP has expired. Please request a new one." });
    }

    const isMatch = await bcrypt.compare(otp.trim(), user.resetPasswordOtp);
    if (!isMatch) {
      user.resetPasswordAttempts = (user.resetPasswordAttempts || 0) + 1;
      if (user.resetPasswordAttempts >= 5) {
        user.resetPasswordOtp = null;
        user.resetPasswordExpires = null;
      }
      await user.save();
      if (user.resetPasswordAttempts >= 5) {
        return res.status(429).json({
          error: "Too many failed attempts. Please request a new reset code.",
        });
      }
      return res
        .status(400)
        .json({ error: "Invalid OTP code. Please check and try again." });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    user.resetPasswordOtp = null;
    user.resetPasswordExpires = null;
    user.resetPasswordAttempts = 0;
    await user.save();

    res.status(200).json({
      message: "Password has been reset successfully! You can now log in.",
    });
  } catch (error) {
    console.error("Error in resetPassword controller:", error.message);
    res.status(isDatabaseUnavailable() ? 503 : 500).json({
      error: isDatabaseUnavailable()
        ? "Database temporarily unavailable. Please try again."
        : "Internal Server Error",
    });
  }
};
