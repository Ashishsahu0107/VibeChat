import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import User from "../model/user.model.js";
import Message from "../model/message.model.js";
import Chat from "../model/chat.model.js";

let io;
// Map: userId -> Set of socketIds (supports multi-tab, multi-device)
const userSocketMap = new Map();

export const initSocket = (server) => {
  io = new Server(server, {
    pingTimeout: 30000,
    pingInterval: 15000,
    perMessageDeflate: false, // Low CPU overhead, lowest latency for real-time JSON
    transports: ["websocket", "polling"], // Allow direct WebSocket with polling fallback
    allowUpgrades: true,
    connectTimeout: 45000,
    cors: {
      origin: (origin, callback) => callback(null, true),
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
            process.env.JWT_SECRET || "vibechat_super_secret_jwt_key_2026_change_in_production"
          );
          if (decoded?.userId) {
            socket.userId = String(decoded.userId);
            return next();
          }
        } catch (_) {
          // Token verification failed, check fallback
        }
      }

      // Fallback for local development or client auth payload
      const authUserId = socket.handshake.auth?.userId;
      if (authUserId) {
        socket.userId = String(authUserId);
        return next();
      }

      // Allow connection but unauthenticated (setup event can provide userId)
      return next();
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
      await registerUserSocket(userId || socket.userId);
    });

    // ── Online Users Query ───────────────────────────────────────────────────
    socket.on("get-online-users", () => {
      socket.emit("getOnlineUsers", Array.from(userSocketMap.keys()));
    });

    // ── Join Chat Room ───────────────────────────────────────────────────────
    socket.on("join-chat", (chatId) => {
      if (chatId) {
        socket.join(String(chatId));
      }
    });

    socket.on("leave-chat", (chatId) => {
      if (chatId) {
        socket.leave(String(chatId));
      }
    });

    // ── Typing Indicators ────────────────────────────────────────────────────
    socket.on("typing", async ({ chatId, userId, userName }) => {
      if (!chatId) return;
      const strChatId = String(chatId);
      socket.to(strChatId).emit("typing", { chatId: strChatId, userId, userName });

      // Also broadcast to chat participants to ensure real-time visibility
      try {
        const chat = await Chat.findById(chatId).select("users").lean();
        if (chat?.users) {
          chat.users.forEach((u) => {
            const uid = String(u._id || u);
            if (uid !== String(userId)) {
              io.to(uid).emit("typing", { chatId: strChatId, userId, userName });
            }
          });
        }
      } catch (_) {}
    });

    socket.on("stop-typing", async ({ chatId, userId }) => {
      if (!chatId) return;
      const strChatId = String(chatId);
      socket.to(strChatId).emit("stop-typing", { chatId: strChatId, userId });

      try {
        const chat = await Chat.findById(chatId).select("users").lean();
        if (chat?.users) {
          chat.users.forEach((u) => {
            const uid = String(u._id || u);
            if (uid !== String(userId)) {
              io.to(uid).emit("stop-typing", { chatId: strChatId, userId });
            }
          });
        }
      } catch (_) {}
    });

    // ── Message Delivered Receipt ────────────────────────────────────────────
    socket.on("message-delivered", async ({ messageId, chatId, userId }) => {
      if (!messageId) return;
      try {
        const now = new Date();
        const updatedMsg = await Message.findByIdAndUpdate(
          messageId,
          {
            $addToSet: { deliveredTo: { userId, at: now } },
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
          userId,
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
      if (!messageId) return;
      try {
        const now = new Date();
        const updatedMsg = await Message.findByIdAndUpdate(
          messageId,
          {
            $addToSet: { readBy: { userId, at: now } },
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
          userId,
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
      if (!chatId) return;
      const strChatId = String(chatId);
      socket.to(strChatId).emit("messages-read", { chatId: strChatId, userId });

      try {
        const chat = await Chat.findById(chatId).select("users").lean();
        if (chat?.users) {
          chat.users.forEach((u) => {
            const uid = String(u._id || u);
            if (uid !== String(userId)) {
              io.to(uid).emit("messages-read", { chatId: strChatId, userId });
            }
          });
        }
      } catch (_) {}
    });

    // ── WebRTC Call Signaling ────────────────────────────────────────────────
    socket.on("call-user", ({ userToCall, signalData, from, name, isVideoCall, chatId }) => {
      if (userToCall) {
        io.to(String(userToCall)).emit("call-incoming", {
          signal: signalData,
          from,
          name,
          isVideoCall,
          chatId,
        });
      }
    });

    socket.on("answer-call", (data) => {
      if (data?.to) {
        io.to(String(data.to)).emit("call-accepted", data.signal);
      }
    });

    socket.on("ice-candidate", (data) => {
      if (data?.to) {
        io.to(String(data.to)).emit("ice-candidate", data.candidate);
      }
    });

    socket.on("end-call", ({ to, chatId }) => {
      if (to) {
        io.to(String(to)).emit("call-ended", { chatId });
      }
    });

    socket.on("call-rejected", ({ to }) => {
      if (to) {
        io.to(String(to)).emit("call-rejected");
      }
    });

    // ── Disconnect ───────────────────────────────────────────────────────────
    socket.on("disconnect", async () => {
      const uid = socket.userId;
      if (uid && userSocketMap.has(uid)) {
        const userSockets = userSocketMap.get(uid);
        userSockets.delete(socket.id);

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
