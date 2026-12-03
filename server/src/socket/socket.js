import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import User from "../model/user.model.js";
import Message from "../model/message.model.js";
import Chat from "../model/chat.model.js";

let io;
// Map: userId -> Set of socketIds (supports multi-tab, multi-device)
const userSocketMap = new Map();
// Map: userId -> { peerId, isVideoCall, chatId, startTime } (tracks active calls)
const activeCalls = new Map();

export const initSocket = (server) => {
  io = new Server(server, {
    pingTimeout: 30000,
    pingInterval: 15000,
    perMessageDeflate: false, // Low CPU overhead, lowest latency for real-time JSON
    transports: ["websocket", "polling"], // Allow direct WebSocket with polling fallback
    allowUpgrades: true,
    connectTimeout: 45000,
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const allowedOrigins = (process.env.FRONTEND_URLS || process.env.FRONTEND_URL || "")
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean);
        if (process.env.NODE_ENV !== "production" || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error("Origin not allowed"));
      },
      credentials: true,
      methods: ["GET", "POST"],
    },
  });

  // ── Secure Socket Authentication Middleware (JWT) ───────────────────────────
  io.use(async (socket, next) => {
    try {
      let token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, "");

      if (!token && socket.handshake.headers?.cookie) {
        const cookies = Object.fromEntries(
          socket.handshake.headers.cookie.split(";").map((c) => {
            const [k, ...v] = c.trim().split("=");
            return [k, decodeURIComponent(v.join("="))];
          })
        );
        token = cookies.jwt;
      }

      if (token) {
        try {
          const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
          );
          if (decoded?.userId) {
            socket.userId = String(decoded.userId);
            return next();
          }
        } catch (_) {}
      }
      return next(new Error("Unauthorized"));
    } catch (err) {
      console.warn("Socket handshake authentication error:", err.message);
      return next();
    }
  });

  io.on("connection", (socket) => {
    // Helper to register user
    const registerUserSocket = async (userId) => {
      if (!userId) return;
      const uid = String(userId);
      socket.userId = uid;
      socket.join(uid);

      if (!userSocketMap.has(uid)) {
        userSocketMap.set(uid, new Set());
      }
      userSocketMap.get(uid).add(socket.id);

      try {
        await User.findByIdAndUpdate(uid, { isOnline: true });
      } catch (_) {}

      const onlineList = Array.from(userSocketMap.keys());
      io.emit("getOnlineUsers", onlineList);
      socket.emit("connected", { userId: uid });
    };

    // Auto-register if userId is identified during handshake
    if (socket.userId) {
      registerUserSocket(socket.userId);
    }

    // ── Setup: explicit registration from client ─────────────────────────────
    socket.on("setup", async (userId) => {
      await registerUserSocket(socket.userId);
    });

    // ── Online Users Query ───────────────────────────────────────────────────
    socket.on("get-online-users", () => {
      socket.emit("getOnlineUsers", Array.from(userSocketMap.keys()));
    });

    // ── Join Chat Room ───────────────────────────────────────────────────────
    socket.on("join-chat", async (chatId) => {
      if (!chatId || !socket.userId) return;
      const chat = await Chat.findById(chatId).select("users").lean();
      if (!chat?.users?.some((u) => String(u) === socket.userId)) return;
      socket.join(String(chatId));
    });

    socket.on("leave-chat", (chatId) => {
      if (chatId) {
        socket.leave(String(chatId));
      }
    });

    // ── Typing Indicators ────────────────────────────────────────────────────
    socket.on("typing", async ({ chatId, userId, userName }) => {
      if (!chatId || !socket.userId) return;
      const chat = await Chat.findById(chatId).select("users").lean();
      if (!chat?.users?.some((u) => String(u) === socket.userId)) return;
      const authenticatedUserId = socket.userId;
      const strChatId = String(chatId);
      socket.to(strChatId).emit("typing", { chatId: strChatId, userId: authenticatedUserId, userName });

      // Also broadcast to chat participants to ensure real-time visibility
      try {
        const chat = await Chat.findById(chatId).select("users").lean();
        if (chat?.users) {
          chat.users.forEach((u) => {
            const uid = String(u._id || u);
            if (uid !== authenticatedUserId) {
              io.to(uid).emit("typing", { chatId: strChatId, userId: authenticatedUserId, userName });
            }
          });
        }
      } catch (_) {}
    });

    socket.on("stop-typing", async ({ chatId, userId }) => {
      if (!chatId || !socket.userId) return;
      const chat = await Chat.findById(chatId).select("users").lean();
      if (!chat?.users?.some((u) => String(u) === socket.userId)) return;
      const authenticatedUserId = socket.userId;
      const strChatId = String(chatId);
      socket.to(strChatId).emit("stop-typing", { chatId: strChatId, userId: authenticatedUserId });

      try {
        const chat = await Chat.findById(chatId).select("users").lean();
        if (chat?.users) {
          chat.users.forEach((u) => {
            const uid = String(u._id || u);
            if (uid !== authenticatedUserId) {
              io.to(uid).emit("stop-typing", { chatId: strChatId, userId: authenticatedUserId });
            }
          });
        }
      } catch (_) {}
    });

    // ── Message Delivered Receipt ────────────────────────────────────────────
    socket.on("message-delivered", async ({ messageId, chatId, userId }) => {
      if (!messageId || !socket.userId) return;
      const authenticatedUserId = socket.userId;
      try {
        const now = new Date();
        const updatedMsg = await Message.findByIdAndUpdate(
          messageId,
          {
            $addToSet: { deliveredTo: { userId: authenticatedUserId, at: now } },
            $set: { status: "delivered" },
          },
          { new: true }
        )
          .select("chatId sender status deliveredTo readBy")
          .lean();

        const statusPayload = {
          messageId,
          chatId: String(chatId || updatedMsg?.chatId || ""),
          status: "delivered",
          userId: authenticatedUserId,
        };

        if (chatId) {
          socket.to(String(chatId)).emit("message-status-updated", statusPayload);
        }
        if (updatedMsg?.sender) {
          io.to(String(updatedMsg.sender)).emit("message-status-updated", statusPayload);
        }
      } catch (_) {}
    });

    // ── Message Read Receipt ─────────────────────────────────────────────────
    socket.on("message-read", async ({ messageId, chatId, userId }) => {
      if (!messageId || !socket.userId) return;
      const authenticatedUserId = socket.userId;
      try {
        const now = new Date();
        const updatedMsg = await Message.findByIdAndUpdate(
          messageId,
          {
            $addToSet: { readBy: { userId: authenticatedUserId, at: now } },
            $set: { status: "read" },
          },
          { new: true }
        )
          .select("chatId sender status deliveredTo readBy")
          .lean();

        const statusPayload = {
          messageId,
          chatId: String(chatId || updatedMsg?.chatId || ""),
          status: "read",
          userId: authenticatedUserId,
        };

        if (chatId) {
          socket.to(String(chatId)).emit("message-status-updated", statusPayload);
        }
        if (updatedMsg?.sender) {
          io.to(String(updatedMsg.sender)).emit("message-status-updated", statusPayload);
        }
      } catch (_) {}
    });

    // ── Bulk Read ────────────────────────────────────────────────────────────
    socket.on("messages-read-bulk", async ({ chatId, userId }) => {
      if (!chatId || !socket.userId) return;
      const authenticatedUserId = socket.userId;
      const strChatId = String(chatId);
      const chat = await Chat.findById(chatId).select("users").lean();
      if (!chat?.users?.some((u) => String(u) === authenticatedUserId)) return;
      socket.to(strChatId).emit("messages-read", { chatId: strChatId, userId: authenticatedUserId });

      try {
        const chat = await Chat.findById(chatId).select("users").lean();
        if (chat?.users) {
          chat.users.forEach((u) => {
            const uid = String(u._id || u);
            if (uid !== authenticatedUserId) {
              io.to(uid).emit("messages-read", { chatId: strChatId, userId: authenticatedUserId });
            }
          });
        }
      } catch (_) {}
    });

    // ── WebRTC Call Signaling ────────────────────────────────────────────────
    socket.on("call-user", async ({ userToCall, signalData, from, name, isVideoCall, chatId }) => {
      if (!userToCall || !socket.userId) return;
      if (chatId) {
        const chat = await Chat.findById(chatId).select("users").lean();
        if (!chat?.users?.some((u) => String(u) === socket.userId)) return;
      }
      const targetUid = String(userToCall);
      const callerUid = socket.userId;

      // 1. Check if receiver is online
      const receiverSockets = userSocketMap.get(targetUid);
      if (!receiverSockets || receiverSockets.size === 0) {
        socket.emit("call-rejected", {
          to: targetUid,
          reason: "offline",
          message: "User is currently offline",
        });
        return;
      }

      // 2. Check if receiver is already in a call
      if (activeCalls.has(targetUid)) {
        socket.emit("call-busy", {
          to: targetUid,
          message: "User is busy on another call",
        });
        return;
      }

      // 3. Register active call pair
      activeCalls.set(callerUid, { peerId: targetUid, isVideoCall, chatId, startTime: new Date() });
      activeCalls.set(targetUid, { peerId: callerUid, isVideoCall, chatId, startTime: new Date() });

      // 4. Relay incoming call event to receiver's sockets
      io.to(targetUid).emit("call-incoming", {
        signal: signalData,
        from: callerUid,
        name: name || "User",
        isVideoCall: Boolean(isVideoCall),
        chatId,
      });
    });

    socket.on("answer-call", (data) => {
      if (data?.to) {
        const targetUid = String(data.to);
        io.to(targetUid).emit("call-accepted", data.signal);
      }
    });

    socket.on("ice-candidate", (data) => {
      if (data?.to && data?.candidate) {
        io.to(String(data.to)).emit("ice-candidate", data.candidate);
      }
    });

    socket.on("end-call", ({ to, chatId, duration }) => {
      const myUid = String(socket.userId || "");
      const peerUid = to ? String(to) : activeCalls.get(myUid)?.peerId;

      activeCalls.delete(myUid);
      if (peerUid) {
        activeCalls.delete(peerUid);
        io.to(peerUid).emit("call-ended", { chatId, duration });
      }
    });

    socket.on("call-rejected", ({ to, reason }) => {
      const myUid = String(socket.userId || "");
      const peerUid = to ? String(to) : activeCalls.get(myUid)?.peerId;

      activeCalls.delete(myUid);
      if (peerUid) {
        activeCalls.delete(peerUid);
        io.to(peerUid).emit("call-rejected", { reason: reason || "declined" });
      }
    });

    socket.on("call-busy", ({ to }) => {
      if (to) {
        io.to(String(to)).emit("call-busy", { message: "User is busy on another call" });
      }
    });

    // ── Disconnect ───────────────────────────────────────────────────────────
    socket.on("disconnect", async () => {
      const uid = socket.userId;
      if (uid && userSocketMap.has(uid)) {
        const userSockets = userSocketMap.get(uid);
        userSockets.delete(socket.id);

        // If in an active call, notify peer that call disconnected
        if (activeCalls.has(uid)) {
          const callInfo = activeCalls.get(uid);
          if (callInfo?.peerId) {
            io.to(callInfo.peerId).emit("call-ended", { reason: "disconnected" });
            activeCalls.delete(callInfo.peerId);
          }
          activeCalls.delete(uid);
        }

        if (userSockets.size === 0) {
          userSocketMap.delete(uid);
          const lastSeen = new Date();
          try {
            await User.findByIdAndUpdate(uid, {
              isOnline: false,
              lastSeen,
            });
          } catch (_) {}
          io.emit("getOnlineUsers", Array.from(userSocketMap.keys()));
          io.emit("user-offline", { userId: uid, lastSeen });
        }
      }
    });
  });

  return io;
};

export const getIo = () => {
  if (!io) throw new Error("Socket.io not initialized!");
  return io;
};

export const getReceiverSocketId = (receiverId) => {
  const sockets = userSocketMap.get(String(receiverId));
  if (sockets && sockets.size > 0) {
    return Array.from(sockets)[0];
  }
  return null;
};
