import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  useCallback,
} from "react";
import { io } from "socket.io-client";
import useAuthStore from "../store/useAuthStore";
import useChatStore from "../store/useChatStore";
import useStatusStore from "../store/useStatusStore";
import toast from "react-hot-toast";

const SocketContext = createContext();

export const useSocket = () => useContext(SocketContext);

let sharedAudioCtx = null;
let lastSoundPlayTime = 0;
let ringtoneInterval = null;
let ringbackInterval = null;

export const startRingtone = () => {
  stopRingtone();
  const playPulse = () => {
    try {
      if (!sharedAudioCtx) {
        sharedAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (sharedAudioCtx.state === "suspended") {
        sharedAudioCtx.resume();
      }

      const osc1 = sharedAudioCtx.createOscillator();
      const osc2 = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();

      osc1.type = "sine";
      osc2.type = "sine";
      osc1.frequency.setValueAtTime(440, sharedAudioCtx.currentTime);
      osc2.frequency.setValueAtTime(480, sharedAudioCtx.currentTime);

      gain.gain.setValueAtTime(0.2, sharedAudioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, sharedAudioCtx.currentTime + 1.2);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(sharedAudioCtx.destination);

      osc1.start(sharedAudioCtx.currentTime);
      osc2.start(sharedAudioCtx.currentTime);
      osc1.stop(sharedAudioCtx.currentTime + 1.2);
      osc2.stop(sharedAudioCtx.currentTime + 1.2);
    } catch {
      // Web Audio is optional and may be blocked by the browser.
    }
  };
  playPulse();
  ringtoneInterval = setInterval(playPulse, 2500);
};

export const stopRingtone = () => {
  if (ringtoneInterval) {
    clearInterval(ringtoneInterval);
    ringtoneInterval = null;
  }
};

export const startRingback = () => {
  stopRingback();
  const playTone = () => {
    try {
      if (!sharedAudioCtx) {
        sharedAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (sharedAudioCtx.state === "suspended") {
        sharedAudioCtx.resume();
      }

      const osc1 = sharedAudioCtx.createOscillator();
      const osc2 = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();

      osc1.type = "sine";
      osc2.type = "sine";
      osc1.frequency.setValueAtTime(400, sharedAudioCtx.currentTime);
      osc2.frequency.setValueAtTime(450, sharedAudioCtx.currentTime);

      gain.gain.setValueAtTime(0.12, sharedAudioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, sharedAudioCtx.currentTime + 1.5);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(sharedAudioCtx.destination);

      osc1.start(sharedAudioCtx.currentTime);
      osc2.start(sharedAudioCtx.currentTime);
      osc1.stop(sharedAudioCtx.currentTime + 1.5);
      osc2.stop(sharedAudioCtx.currentTime + 1.5);
    } catch {
      // Web Audio is optional and may be blocked by the browser.
    }
  };
  playTone();
  ringbackInterval = setInterval(playTone, 3000);
};

export const stopRingback = () => {
  if (ringbackInterval) {
    clearInterval(ringbackInterval);
    ringbackInterval = null;
  }
};

export const playNotificationSound = (type = "receive") => {
  try {
    const currentUser = useAuthStore.getState().authUser;
    if (currentUser?.settings?.soundEnabled === false) return;

    // Prevent duplicate sounds playing within 100ms
    const now = Date.now();
    if (now - lastSoundPlayTime < 100) return;
    lastSoundPlayTime = now;

    if (!sharedAudioCtx) {
      sharedAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }

    // Resume context if suspended (browser auto-play policy)
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume();
    }

    const oscillator = sharedAudioCtx.createOscillator();
    const gainNode = sharedAudioCtx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(sharedAudioCtx.destination);

    if (type === "receive") {
      // Two quick beeps for incoming
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(800, sharedAudioCtx.currentTime);
      oscillator.frequency.setValueAtTime(
        1200,
        sharedAudioCtx.currentTime + 0.1,
      );

      gainNode.gain.setValueAtTime(0, sharedAudioCtx.currentTime);
      gainNode.gain.linearRampToValueAtTime(
        0.3,
        sharedAudioCtx.currentTime + 0.05,
      );
      gainNode.gain.exponentialRampToValueAtTime(
        0.001,
        sharedAudioCtx.currentTime + 0.2,
      );

      oscillator.start(sharedAudioCtx.currentTime);
      oscillator.stop(sharedAudioCtx.currentTime + 0.2);
    } else if (type === "send") {
      // Single gentle pop/woosh for sent
      oscillator.type = "triangle";
      oscillator.frequency.setValueAtTime(300, sharedAudioCtx.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(
        100,
        sharedAudioCtx.currentTime + 0.1,
      );

      gainNode.gain.setValueAtTime(0, sharedAudioCtx.currentTime);
      gainNode.gain.linearRampToValueAtTime(
        0.1,
        sharedAudioCtx.currentTime + 0.02,
      );
      gainNode.gain.exponentialRampToValueAtTime(
        0.001,
        sharedAudioCtx.currentTime + 0.15,
      );

      oscillator.start(sharedAudioCtx.currentTime);
      oscillator.stop(sharedAudioCtx.currentTime + 0.15);
    }
  } catch {
    // Ignore if browser blocks auto-play
  }
};

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const socketRef = useRef(null);
  const { authUser } = useAuthStore();
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [socketConnected, setSocketConnected] = useState(false);
  const [typingUsers, setTypingUsers] = useState({}); // { chatId: [{ userId, userName }] }

  // Call State
  const [receivingCall, setReceivingCall] = useState(false);
  const [callerSignal, setCallerSignal] = useState(null);
  const [callerName, setCallerName] = useState("");
  const [callerId, setCallerId] = useState("");
  const [isVideoCall, setIsVideoCall] = useState(false);
  const [callChatId, setCallChatId] = useState(null);
  const [incomingIceCandidates, setIncomingIceCandidates] = useState([]);

  // Browser notification
  const showBrowserNotification = useCallback((title, body, icon) => {
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(title, { body, icon: icon || "/favicon.ico" });
    }
  }, []);

  useEffect(() => {
    // Request notification permission
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    if (!authUser) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setSocket(null);
      setSocketConnected(false);
      setOnlineUsers([]);
      setTypingUsers({});
      return;
    }

    const isLocalhost =
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1" ||
        window.location.hostname.startsWith("192.168.") ||
        window.location.hostname.startsWith("10.") ||
        window.location.hostname.endsWith(".local"));

    const socketUrl = isLocalhost
      ? `http://${window.location.hostname}:4500`
      : import.meta.env.VITE_API_BASE_URL || "/";

    // Direct WebSocket prioritized with polling fallback for zero latency
    const newSocket = io(socketUrl, {
      transports: ["websocket", "polling"],
      withCredentials: true,
      auth: {
        token: authUser.token || localStorage.getItem("token") || "",
        userId: String(authUser._id),
      },
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
    });

    socketRef.current = newSocket;
    setSocket(newSocket);

    // Online/offline window recovery
    const handleOnline = () => {
      if (newSocket && newSocket.disconnected) {
        newSocket.connect();
      }
    };
    window.addEventListener("online", handleOnline);

    newSocket.on("connect", () => {
      setSocketConnected(true);
      newSocket.emit("setup", String(authUser._id));
      newSocket.emit("get-online-users");
    });

    newSocket.on("connected", () => {
      setSocketConnected(true);
    });

    newSocket.on("disconnect", (reason) => {
      setSocketConnected(false);
      if (reason === "io server disconnect") {
        newSocket.connect();
      }
    });

    newSocket.on("connect_error", () => {
      setSocketConnected(false);
    });

    newSocket.on("reconnect", () => {
      setSocketConnected(true);
      newSocket.emit("setup", String(authUser._id));
      newSocket.emit("get-online-users");
    });

    // ── Online Users ────────────────────────────────────────────────────────
    newSocket.on("getOnlineUsers", (users) => {
      if (Array.isArray(users)) {
        setOnlineUsers(users.map(String));
      }
    });

    newSocket.on("user-offline", ({ userId }) => {
      if (userId) {
        setOnlineUsers((prev) => prev.filter((id) => String(id) !== String(userId)));
      }
    });

    // ── Instant Real-time Live Message Received ─────────────────────────────
    newSocket.on("message-received", (newMessage) => {
      if (!newMessage || !newMessage.chatId) return;

      const {
        selectedChat,
        addMessage,
        fetchChats,
        updateLatestMessage,
        markAsRead,
        incrementUnread,
        chats,
      } = useChatStore.getState();

      const currentUser = useAuthStore.getState().authUser;
      const currentUserId = String(currentUser?._id || "");
      const senderId = String(newMessage.sender?._id || newMessage.sender || "");
      const targetChatId = String(newMessage.chatId?._id || newMessage.chatId || "");
      const currentSelectedChatId = String(selectedChat?._id || "");
      const isInCurrentChat = Boolean(currentSelectedChatId && currentSelectedChatId === targetChatId);

      // Always update latest message and re-order recent chats list in real time
      updateLatestMessage(targetChatId, newMessage);

      if (isInCurrentChat) {
        // Active chat: append immediately & mark as read
        addMessage(newMessage);

        if (senderId !== currentUserId) {
          markAsRead(targetChatId);
          if (currentUser?.settings?.soundEnabled !== false) {
            playNotificationSound("receive");
          }
          // Notify sender that message is read
          newSocket.emit("message-read", {
            messageId: newMessage._id,
            chatId: targetChatId,
            userId: currentUserId,
          });
        }
      } else {
        // Inactive chat: increment unread count & notify
        if (senderId !== currentUserId) {
          const chatExists = (chats || []).some((c) => String(c._id) === targetChatId);
          if (chatExists) {
            incrementUnread(targetChatId);
          } else {
            fetchChats();
          }

          // Emit delivered receipt back to sender immediately
          newSocket.emit("message-delivered", {
            messageId: newMessage._id,
            chatId: targetChatId,
            userId: currentUserId,
          });

          if (currentUser?.settings?.soundEnabled !== false) {
            playNotificationSound("receive");
          }

          const senderName = newMessage.sender?.fullName || "Someone";
          const msgPreview =
            newMessage.content?.substring(0, 50) ||
            (newMessage.attachments?.length ? "📎 Attachment" : "New message");

          if (currentUser?.settings?.notifications !== false) {
            showBrowserNotification(
              `New message from ${senderName}`,
              msgPreview,
              newMessage.sender?.profilePic
            );
          }

          toast(`💬 ${senderName}: ${msgPreview}`, { duration: 3000 });
        }
      }
    });

    // ── Message Edited ──────────────────────────────────────────────────────
    newSocket.on("message-edited", (editedMessage) => {
      useChatStore.getState().updateEditedMessage(editedMessage);
    });

    // ── Message Deleted ─────────────────────────────────────────────────────
    newSocket.on("message-deleted", ({ messageId, forEveryone }) => {
      useChatStore.getState().handleMessageDeleted({ messageId, forEveryone });
    });

    // ── Message Reaction ────────────────────────────────────────────────────
    newSocket.on("message-reaction", (data) => {
      useChatStore.getState().handleReaction(data);
    });

    // ── Message Status (Delivered / Read) ───────────────────────────────────
    newSocket.on("message-status-updated", (data) => {
      if (data?.messageId && data?.status) {
        useChatStore
          .getState()
          .updateMessageStatus(data.messageId, data.status, data.userId);
      }
    });

    // ── Bulk Read ───────────────────────────────────────────────────────────
    newSocket.on("messages-read", ({ chatId, userId }) => {
      const { messages } = useChatStore.getState();
      messages.forEach((m) => {
        const mChatId = String(m.chatId?._id || m.chatId || "");
        if (mChatId === String(chatId)) {
          useChatStore.getState().updateMessageStatus(m._id, "read", userId);
        }
      });
    });

    // ── Typing ──────────────────────────────────────────────────────────────
    newSocket.on("typing", ({ chatId, userId, userName }) => {
      if (!chatId || !userId) return;
      const strChatId = String(chatId);
      setTypingUsers((prev) => {
        const chatTypers = prev[strChatId] || [];
        if (chatTypers.some((t) => String(t.userId) === String(userId))) return prev;
        return { ...prev, [strChatId]: [...chatTypers, { userId: String(userId), userName }] };
      });
    });

    newSocket.on("stop-typing", ({ chatId, userId }) => {
      if (!chatId || !userId) return;
      const strChatId = String(chatId);
      setTypingUsers((prev) => ({
        ...prev,
        [strChatId]: (prev[strChatId] || []).filter((t) => String(t.userId) !== String(userId)),
      }));
    });

    // ── Group Events ────────────────────────────────────────────────────────
    newSocket.on("group-created", (group) => {
      useChatStore.getState().handleGroupCreated(group);
    });

    newSocket.on("group-updated", (updatedChat) => {
      useChatStore.getState().handleGroupUpdated(updatedChat);
    });

    newSocket.on("removed-from-group", ({ chatId }) => {
      useChatStore.getState().deleteChat(chatId);
      toast("You were removed from a group");
    });

    // ── Status Events ───────────────────────────────────────────────────────
    newSocket.on("new-status", (status) => {
      useStatusStore.getState().handleSocketNewStatus(status);
    });

    newSocket.on("status-viewed", (data) => {
      useStatusStore.getState().handleSocketStatusViewed(data);
    });

    newSocket.on("status-deleted", () => {
      useStatusStore.getState().fetchStatuses();
    });

    // ── WebRTC Calls ────────────────────────────────────────────────────────
    newSocket.on("call-incoming", (data) => {
      // If already in an active call or receiving a call, report busy
      if (receivingCall) {
        newSocket.emit("call-busy", { to: data.from });
        return;
      }
      setReceivingCall(true);
      setCallerSignal(data.signal);
      setCallerId(data.from);
      setCallerName(data.name);
      setIsVideoCall(Boolean(data.isVideoCall));
      setCallChatId(data.chatId);
      setIncomingIceCandidates([]);
      startRingtone();
    });

    newSocket.on("call-ended", () => {
      stopRingtone();
      stopRingback();
      clearCall();
    });

    newSocket.on("call-rejected", () => {
      stopRingtone();
      stopRingback();
      clearCall();
    });

    newSocket.on("ice-candidate", (candidate) => {
      if (candidate) {
        setIncomingIceCandidates((prev) => [...prev, candidate]);
      }
    });

    return () => {
      window.removeEventListener("online", handleOnline);
      stopRingtone();
      stopRingback();
      newSocket.disconnect();
      socketRef.current = null;
    };
  }, [authUser?._id]);

  const clearCall = () => {
    stopRingtone();
    stopRingback();
    setReceivingCall(false);
    setCallerSignal(null);
    setCallerId("");
    setCallerName("");
    setIsVideoCall(false);
    setCallChatId(null);
    setIncomingIceCandidates([]);
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        socketConnected,
        onlineUsers,
        typingUsers,
        receivingCall,
        callerSignal,
        callerName,
        callerId,
        isVideoCall,
        callChatId,
        clearCall,
        startRingtone,
        stopRingtone,
        startRingback,
        stopRingback,
        playNotificationSound,
        incomingIceCandidates,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};
