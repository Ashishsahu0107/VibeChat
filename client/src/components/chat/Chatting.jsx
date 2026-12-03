import React, { useState, useEffect, useRef } from "react";
import useChatStore from "../../store/useChatStore";
import useAuthStore from "../../store/useAuthStore";
import { useSocket } from "../../context/SocketContext";
import EmojiPicker from "emoji-picker-react";
import {
  FiSend,
  FiPaperclip,
  FiSmile,
  FiMoreVertical,
  FiVideo,
  FiPhone,
  FiTrash,
  FiX,
  FiChevronDown,
  FiSearch,
  FiArrowLeft,
  FiMessageSquare,
  FiPlay,
} from "react-icons/fi";
import { BsCheck, BsCheckAll, BsMicFill, BsFillStarFill, BsStopCircle } from "react-icons/bs";
import {
  MdOutlineReply,
  MdDelete,
  MdEdit,
  MdForward,
  MdContentCopy,
  MdStar,
  MdInfoOutline,
} from "react-icons/md";
import AudioCall from "./AudioCall";
import VideoCall from "./VideoCall";
import CustomAudioPlayer from "./CustomAudioPlayer";
import ChatInfoPanel from "./ChatInfoPanel";
import MediaViewerModal from "./MediaViewerModal";
import toast from "react-hot-toast";
import {
  IoDocumentText,
  IoImages,
  IoCamera,
  IoHeadset,
  IoPerson,
  IoBarChart,
  IoCalendar,
  IoSparkles,
  IoLocation,
} from "react-icons/io5";
import {
  PollModal,
  ContactModal,
  EventModal,
  LocationModal,
  MessageInfoModal,
  StickerModal,
  CameraModal,
  AudioModal,
} from "./AttachmentModals";

// ── Date Separator ─────────────────────────────────────────────────────────────
const DateSeparator = ({ date }) => {
  const d = new Date(date);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  let label;
  if (d.toDateString() === today.toDateString()) label = "Today";
  else if (d.toDateString() === yesterday.toDateString()) label = "Yesterday";
  else
    label = d.toLocaleDateString([], {
      weekday: "long",
      month: "short",
      day: "numeric",
    });

  return (
    <div className="flex items-center gap-3 my-4 px-6">
      <div className="flex-1 h-px bg-white/[0.08]" />
      <span className="text-[11px] font-semibold text-cyan-300/90 bg-[#0c1427]/80 backdrop-blur-md px-3.5 py-1 rounded-full whitespace-nowrap border border-white/10 shadow-sm">
        {label}
      </span>
      <div className="flex-1 h-px bg-white/[0.08]" />
    </div>
  );
};

// ── Reaction Emoji Bar ──────────────────────────────────────────────────────────
const QUICK_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

const ReactionBar = ({ onReact, onClose }) => (
  <div className="flex items-center gap-1.5 bg-[#0c1427]/90 border border-white/20 backdrop-blur-xl rounded-full px-2.5 py-1.5 shadow-2xl">
    {QUICK_EMOJIS.map((emoji) => (
      <button
        key={emoji}
        className="text-xl hover:scale-130 transition-transform cursor-pointer p-0.5 active:scale-95"
        onClick={() => {
          onReact(emoji);
          onClose();
        }}
      >
        {emoji}
      </button>
    ))}
  </div>
);

// ── Message Context Menu ─────────────────────────────────────────────────────
const MessageContextMenu = ({
  x,
  y,
  message,
  isMe,
  onClose,
  onReply,
  onEdit,
  onDelete,
  onCopy,
  onStar,
  onForward,
  onReact,
  onInfo,
}) => {
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) onClose();
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [onClose]);

  return (
    <div
      ref={menuRef}
      className="fixed z-[1000] glass-panel border border-white/15 rounded-2xl shadow-2xl overflow-hidden w-52 animate-in fade-in zoom-in-95 duration-150"
      style={{ top: y, left: x }}
    >
      {/* Quick Reactions */}
      <div className="px-3 py-2 border-b border-white/10 flex justify-center">
        <ReactionBar onReact={onReact} onClose={onClose} />
      </div>

      <div className="py-1">
        <MenuItem
          icon={<MdInfoOutline size={16} />}
          label="Message info"
          onClick={() => {
            onInfo && onInfo(message);
            onClose();
          }}
        />
        <MenuItem
          icon={<MdOutlineReply size={16} />}
          label="Reply"
          onClick={() => {
            onReply();
            onClose();
          }}
        />
        <MenuItem
          icon={<MdContentCopy size={16} />}
          label="Copy text"
          onClick={() => {
            onCopy();
            onClose();
          }}
        />
        <MenuItem
          icon={<MdForward size={16} />}
          label="Forward"
          onClick={() => {
            onForward();
            onClose();
          }}
        />
        <MenuItem
          icon={<MdStar size={16} />}
          label="Star message"
          onClick={() => {
            onStar();
            onClose();
          }}
        />
        {isMe && !message.isDeleted && (
          <MenuItem
            icon={<MdEdit size={16} />}
            label="Edit"
            onClick={() => {
              onEdit();
              onClose();
            }}
          />
        )}
        {isMe && !message.isDeleted && (
          <MenuItem
            icon={<MdDelete size={16} />}
            label="Delete for everyone"
            onClick={() => {
              onDelete(true);
              onClose();
            }}
            className="text-rose-400 hover:text-rose-300"
          />
        )}
        <MenuItem
          icon={<MdDelete size={16} />}
          label="Delete for me"
          onClick={() => {
            onDelete(false);
            onClose();
          }}
          className="text-rose-400 hover:text-rose-300"
        />
      </div>
    </div>
  );
};

const MenuItem = ({ icon, label, onClick, className = "" }) => (
  <button
    className={`w-full flex items-center gap-3 px-4 py-2 text-xs font-medium hover:bg-white/[0.08] transition-colors text-left text-slate-200 cursor-pointer ${className}`}
    onClick={onClick}
  >
    <span className="shrink-0">{icon}</span>
    <span>{label}</span>
  </button>
);

// ── Read Ticks ─────────────────────────────────────────────────────────────────
const ReadTicks = ({ msg, authUserId }) => {
  if (String(msg.sender?._id || msg.sender) !== String(authUserId)) return null;
  if (msg.isDeleted) return null;
  if (msg.status === "sending") {
    return (
      <span
        className="w-2.5 h-2.5 border border-white/50 border-t-transparent rounded-full animate-spin shrink-0 inline-block"
        title="Sending..."
      />
    );
  }
  if (msg.status === "failed") {
    return (
      <span
        className="text-[10px] text-rose-400 font-bold shrink-0 cursor-pointer"
        title="Sending failed. Click to retry."
      >
        ⚠️
      </span>
    );
  }
  if (msg.status === "read" || (msg.readBy && msg.readBy.length > 0)) {
    return <BsCheckAll size={14} className="text-cyan-400 shrink-0" title="Read" />;
  }
  if (msg.status === "delivered" || (msg.deliveredTo && msg.deliveredTo.length > 0)) {
    return <BsCheckAll size={14} className="text-white/50 shrink-0" title="Delivered" />;
  }
  return <BsCheck size={14} className="text-white/50 shrink-0" title="Sent" />;
};

// ── Attachment Renderer ─────────────────────────────────────────────────────────
const AttachmentRenderer = ({ attachment, onMediaClick }) => {
  if (attachment.type === "image") {
    return (
      <img
        src={attachment.url}
        alt={attachment.name || "Image"}
        onClick={() => onMediaClick && onMediaClick(attachment.url)}
        className="rounded-lg max-w-[220px] max-h-[220px] object-cover mt-1 cursor-pointer hover:opacity-90 transition-opacity"
        loading="lazy"
      />
    );
  }
  if (attachment.type === "video") {
    return (
      <div
        className="relative cursor-pointer mt-1 max-w-[260px] max-h-[180px] rounded-lg overflow-hidden"
        onClick={() => onMediaClick && onMediaClick(attachment.url)}
      >
        <video
          src={attachment.url}
          className="w-full h-full object-cover pointer-events-none"
        />
        <div className="absolute inset-0 flex items-center justify-center bg-black/30 hover:bg-black/40 transition-colors">
          <FiPlay size={32} className="text-white drop-shadow-md" />
        </div>
      </div>
    );
  }
  if (attachment.type === "audio") {
    return <CustomAudioPlayer src={attachment.url} />;
  }
  return (
    <a
      href={attachment.url}
      target="_blank"
      rel="noreferrer"
      className="flex items-center gap-2 bg-base-200/50 rounded-lg px-3 py-2 mt-1 hover:bg-base-300/50 transition-colors max-w-[240px]"
    >
      <FiPaperclip size={18} className="shrink-0" />
      <span className="text-sm truncate">{attachment.name || "Document"}</span>
    </a>
  );
};

// ── Rich Content Renderer ──────────────────────────────────────────────────────
const RichContentRenderer = ({ content, msgId }) => {
  const [selectedPollOption, setSelectedPollOption] = useState(() => {
    try {
      return localStorage.getItem(`poll_vote_${msgId}`) || null;
    } catch {
      return null;
    }
  });

  if (!content) return null;

  // Poll Detection
  if (content.startsWith("📊 *Poll:") || content.includes("*Poll:")) {
    const lines = content.split("\n");
    const titleLine = lines.find((l) => l.includes("*Poll:")) || lines[0];
    const question = titleLine.replace(/.*\*Poll:\s*/, "").replace(/\*.*$/, "").trim();
    const options = lines
      .filter((l) => l.trim().startsWith("🔘") || l.trim().startsWith("•"))
      .map((l) => l.replace(/^[🔘•]\s*/u, "").trim())
      .filter(Boolean);

    const handleVote = (opt) => {
      setSelectedPollOption(opt);
      try {
        localStorage.setItem(`poll_vote_${msgId}`, opt);
      } catch {
        // Poll votes are optional and may be blocked by storage policy.
      }
    };

    return (
      <div className="space-y-2.5 my-1 min-w-[220px] max-w-[300px]">
        <div className="flex items-center gap-2 pb-1 border-b border-white/10">
          <span className="w-6 h-6 rounded-lg bg-amber-500/20 text-[#eab308] flex items-center justify-center text-xs">
            📊
          </span>
          <span className="font-semibold text-xs tracking-wide text-white">Poll</span>
        </div>
        <p className="font-bold text-sm text-white break-words">{question}</p>
        <div className="space-y-1.5">
          {options.map((opt, idx) => {
            const isSelected = selectedPollOption === opt;
            const percentage = isSelected ? 100 : selectedPollOption ? 0 : 0;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleVote(opt)}
                className={`w-full text-left p-2.5 rounded-xl border transition-all relative overflow-hidden cursor-pointer ${
                  isSelected
                    ? "border-cyan-400 bg-cyan-500/20 text-white shadow-sm shadow-cyan-500/30"
                    : "border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200"
                }`}
              >
                {selectedPollOption && (
                  <div
                    className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                      isSelected ? "bg-cyan-500/30" : "bg-white/[0.04]"
                    }`}
                    style={{ width: `${percentage}%` }}
                  />
                )}
                <div className="relative flex items-center justify-between gap-2 z-10 text-xs">
                  <span className="font-medium truncate">{opt}</span>
                  {isSelected && <span className="text-cyan-400 font-bold">✓</span>}
                </div>
              </button>
            );
          })}
        </div>
        <div className="text-[10px] text-slate-400 pt-0.5">
          {selectedPollOption ? "1 vote recorded" : "Tap an option to vote"}
        </div>
      </div>
    );
  }

  // Location Sharing Detection
  if (content.startsWith("📍 *Location") || content.includes("*Location Sharing*")) {
    const latMatch = content.match(/Latitude:\s*([0-9.-]+)/i);
    const lngMatch = content.match(/Longitude:\s*([0-9.-]+)/i);
    const mapUrlMatch = content.match(/https:\/\/www\.google\.com\/maps[^\s]+/);
    const lat = latMatch ? latMatch[1] : null;
    const lng = lngMatch ? lngMatch[1] : null;
    const mapUrl = mapUrlMatch
      ? mapUrlMatch[0]
      : lat && lng
      ? `https://www.google.com/maps?q=${lat},${lng}`
      : null;

    return (
      <div className="space-y-2 my-1 min-w-[210px] max-w-[280px]">
        <div className="flex items-center gap-2 pb-1 border-b border-white/10">
          <span className="w-6 h-6 rounded-lg bg-emerald-500/20 text-[#10b981] flex items-center justify-center text-xs">
            📍
          </span>
          <span className="font-semibold text-xs text-white">Location Shared</span>
        </div>
        {lat && lng && (
          <div className="text-xs text-slate-300 font-mono bg-black/25 px-2.5 py-1.5 rounded-lg border border-white/10">
            {lat}, {lng}
          </div>
        )}
        {mapUrl && (
          <a
            href={mapUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-semibold text-xs shadow-md shadow-emerald-600/20 transition-all hover:scale-102 cursor-pointer no-underline"
          >
            <IoLocation size={16} /> Open in Google Maps
          </a>
        )}
      </div>
    );
  }

  // Contact Card Detection
  if (content.startsWith("👤 *Contact") || content.includes("*Contact Card*")) {
    const nameMatch = content.match(/Name:\s*([^\n]+)/i);
    const phoneMatch = content.match(/(?:Phone|Email):\s*([^\n]+)/i);
    const name = nameMatch ? nameMatch[1].trim() : "Contact";
    const phone = phoneMatch ? phoneMatch[1].trim() : "";

    return (
      <div className="space-y-2.5 my-1 min-w-[200px] max-w-[260px]">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-white font-bold text-sm shadow-md">
            {name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="font-bold text-xs text-white truncate">{name}</h4>
            {phone && (
              <p className="text-[11px] text-slate-300 truncate font-mono">{phone}</p>
            )}
          </div>
        </div>
        {phone && (
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(phone);
              toast.success("Contact info copied");
            }}
            className="w-full py-1.5 px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-white font-medium text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            📋 Copy Info
          </button>
        )}
      </div>
    );
  }

  // Event Detection
  if (content.startsWith("📅 *Event:") || content.includes("*Event:")) {
    const titleMatch = content.match(/\*Event:\s*([^*\n]+)\*/i);
    const dateMatch = content.match(/🗓️\s*\*Date:\*\s*([^\n]+)/i);
    const locMatch = content.match(/📍\s*\*Location:\*\s*([^\n]+)/i);

    return (
      <div className="space-y-2 my-1 min-w-[200px] max-w-[270px]">
        <div className="flex items-center gap-2 pb-1 border-b border-white/10">
          <span className="w-6 h-6 rounded-lg bg-rose-500/20 text-[#f43f5e] flex items-center justify-center text-xs">
            📅
          </span>
          <span className="font-semibold text-xs text-white">Event</span>
        </div>
        <h4 className="font-bold text-sm text-white">
          {titleMatch ? titleMatch[1].trim() : "Upcoming Event"}
        </h4>
        {dateMatch && (
          <div className="text-xs text-slate-200 flex items-center gap-1.5">
            <span>🗓️</span> {dateMatch[1].trim()}
          </div>
        )}
        {locMatch && (
          <div className="text-xs text-slate-300 flex items-center gap-1.5">
            <span>📍</span> {locMatch[1].trim()}
          </div>
        )}
      </div>
    );
  }

  // Sticker Detection
  if (content.startsWith("✨ *Sticker:*") || content.includes("*Sticker:*")) {
    const emojiMatch = content.match(/Sticker:\*\s*(\S+)/);
    const emoji = emojiMatch ? emojiMatch[1] : "✨";
    return (
      <div className="py-1 px-2 flex items-center justify-center">
        <span className="text-5xl filter drop-shadow-[0_4px_12px_rgba(0,0,0,0.5)] select-none hover:scale-110 transition-transform inline-block">
          {emoji}
        </span>
      </div>
    );
  }

  return (
    <p className="text-[14px] leading-relaxed break-words whitespace-pre-wrap font-normal">
      {content}
    </p>
  );
};

// ── Message Bubble ──────────────────────────────────────────────────────────────
const MessageBubble = React.memo(({
  msg,
  isMe,
  isGroup,
  authUser,
  onContextMenu,
  onReact,
  onMediaClick,
}) => {
  const isDeleted = msg.isDeleted;
  const starredByMe = msg.starredBy?.some(
    (id) => id === authUser._id || id?.toString() === authUser._id,
  );

  const reactionGroups = (msg.reactions || []).reduce((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] || 0) + 1;
    return acc;
  }, {});

  return (
    <div
      id={`msg-${msg._id}`}
      className={`flex ${isMe ? "justify-end" : "justify-start"} group px-2`}
    >
      {/* Avatar for group non-me messages */}
      {!isMe && isGroup && (
        <div className="w-8 h-8 rounded-full overflow-hidden shrink-0 mr-2 mt-auto mb-1">
          <img
            src={
              msg.sender?.profilePic ||
              `https://ui-avatars.com/api/?name=${msg.sender?.fullName}`
            }
            alt=""
            className="w-full h-full object-cover"
          />
        </div>
      )}

      <div
        className={`max-w-[72%] ${isMe ? "items-end" : "items-start"} flex flex-col`}
      >
        {/* Sender name (group) */}
        {!isMe && isGroup && (
          <span className="text-[11px] font-semibold text-primary ml-1 mb-0.5">
            {msg.sender?.fullName}
          </span>
        )}

        {/* Reply preview */}
        {msg.replyTo && !isDeleted && (
          <div
            className={`flex gap-2 mb-1.5 rounded-xl px-3 py-1.5 text-xs max-w-full cursor-pointer backdrop-blur-md transition-all ${
              isMe
                ? "bg-black/30 border-l-2 border-cyan-300 text-white"
                : "bg-white/[0.08] border-l-2 border-cyan-400 text-slate-200"
            }`}
            onClick={() => {
              const el = document.getElementById(`msg-${msg.replyTo._id}`);
              if (el)
                el.scrollIntoView({ behavior: "smooth", block: "center" });
            }}
          >
            <div className="min-w-0">
              <div className="font-semibold text-cyan-300 truncate">
                {msg.replyTo.sender?.fullName || "Unknown"}
              </div>
              <div className="truncate text-slate-300/80">
                {msg.replyTo.content ||
                  (msg.replyTo.attachments?.length ? "📎 Attachment" : "")}
              </div>
            </div>
          </div>
        )}

        {/* Forwarded tag */}
        {msg.isForwarded && !isDeleted && (
          <span className="text-[10px] text-slate-400 flex items-center gap-1 mb-0.5 italic">
            <MdForward size={12} className="text-cyan-400" /> Forwarded
          </span>
        )}

        {/* Bubble */}
        <div
          onContextMenu={(e) => onContextMenu(e, msg)}
          className={`relative px-3.5 py-2.5 rounded-2xl shadow-lg cursor-pointer select-text transition-all
            ${
              isMe
                ? "bg-gradient-to-r from-blue-600/90 via-purple-600/90 to-cyan-600/85 text-white rounded-2xl rounded-br-xs border border-white/20 shadow-md shadow-purple-600/25 backdrop-blur-md"
                : "glass-panel bg-[#0d1428]/85 backdrop-blur-2xl text-slate-100 rounded-2xl rounded-bl-xs border border-white/[0.12] shadow-lg shadow-black/40"
            }
            ${isDeleted ? "opacity-60 italic" : ""}
          `}
        >
          {/* Attachments */}
          {!isDeleted && msg.attachments?.length > 0 && (
            <div className="mb-1">
              {msg.attachments.map((att, i) => (
                <AttachmentRenderer
                  key={i}
                  attachment={att}
                  onMediaClick={onMediaClick}
                />
              ))}
            </div>
          )}

          {/* Text & Rich Content */}
          {msg.content && (
            <RichContentRenderer
              content={msg.content}
              isMe={isMe}
              msgId={msg._id}
            />
          )}

          {/* Edited badge */}
          {msg.isEdited && !isDeleted && (
            <span
              className={`text-[10px] ${isMe ? "text-cyan-200/80" : "text-slate-400"} ml-1`}
            >
              (edited)
            </span>
          )}

          {/* Time + ticks */}
          <div className="flex items-center gap-1.5 mt-1 justify-end">
            <span
              className={`text-[10px] ${isMe ? "text-white/75" : "text-slate-400"} whitespace-nowrap`}
            >
              {new Date(msg.createdAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
            {isMe && <ReadTicks msg={msg} authUserId={authUser._id} />}
            {starredByMe && (
              <BsFillStarFill
                size={10}
                className={isMe ? "text-amber-300" : "text-amber-400"}
              />
            )}
          </div>
        </div>

        {/* Reactions */}
        {Object.keys(reactionGroups).length > 0 && (
          <div
            className={`flex flex-wrap gap-1 mt-1 ${isMe ? "justify-end" : "justify-start"}`}
          >
            {Object.entries(reactionGroups).map(([emoji, count]) => (
              <button
                key={emoji}
                onClick={() => onReact(msg._id, emoji)}
                className="flex items-center gap-1 bg-[#0c1427]/90 border border-white/15 backdrop-blur-md rounded-full px-2 py-0.5 text-xs text-white hover:border-cyan-400/40 hover:scale-105 transition-all shadow-sm cursor-pointer"
              >
                <span>{emoji}</span>
                {count > 1 && (
                  <span className="text-[10px] font-bold text-cyan-300">{count}</span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

// ── Typing Indicator ─────────────────────────────────────────────────────────
const TypingIndicator = ({ typingList, isGroup }) => {
  if (!typingList || typingList.length === 0) return null;

  let label;
  if (isGroup) {
    const names = typingList.map((t) => t.userName?.split(" ")[0]).join(", ");
    label = `${names} ${typingList.length === 1 ? "is" : "are"} typing…`;
  } else {
    label = "typing…";
  }

  return (
    <div className="flex items-center gap-2 px-4 py-1">
      <div className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="w-1.5 h-1.5 bg-primary/70 rounded-full animate-bounce"
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </div>
      <span className="text-[11px] text-primary font-medium">{label}</span>
    </div>
  );
};

// ── Main Chatting Component ────────────────────────────────────────────────────
const Chatting = ({ selectedUser, onBack }) => {
  const [content, setContent] = useState("");
  const {
    messages,
    fetchMessages,
    sendMessage,
    uploadAttachment,
    messagesLoading,
    editMessage,
    deleteMessage,
    reactToMessage,
    starMessage,
    searchMessages,
    loadMoreMessages,
    messagesPagination,
    markAsRead,
    chats,
  } = useChatStore();
  const { authUser } = useAuthStore();
  const { socket, onlineUsers, typingUsers, playNotificationSound } =
    useSocket();

  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [typing, setTyping] = useState(false);
  const [selectedMediaUrl, setSelectedMediaUrl] = useState(null);

  const allMedia = React.useMemo(() => {
    const media = [];
    messages.forEach((msg) => {
      msg.attachments?.forEach((att) => {
        if (att.type === "image" || att.type === "video") {
          media.push(att);
        }
      });
    });
    return media;
  }, [messages]);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedAudio, setRecordedAudio] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [filePreview, setFilePreview] = useState(null);
  const [filePreviews, setFilePreviews] = useState([]);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [replyTo, setReplyTo] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  const [contextMenu, setContextMenu] = useState(null); // { x, y, message }
  const [showChatInfo, setShowChatInfo] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const [outgoingCallType, setOutgoingCallType] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
  const [showPollModal, setShowPollModal] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showEventModal, setShowEventModal] = useState(false);
  const [showStickerModal, setShowStickerModal] = useState(false);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [showAudioModal, setShowAudioModal] = useState(false);
  const [selectedMessageInfo, setSelectedMessageInfo] = useState(null);

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const fileInputRef = useRef(null);
  const documentInputRef = useRef(null);
  const photoVideoInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const audioInputRef = useRef(null);
  const attachmentMenuRef = useRef(null);
  const attachmentButtonRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const messagesContainerRef = useRef(null);
  const inputRef = useRef(null);
  const isSendingRef = useRef(false);

  const clearFileInputs = () => {
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (documentInputRef.current) documentInputRef.current.value = "";
    if (photoVideoInputRef.current) photoVideoInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
    if (audioInputRef.current) audioInputRef.current.value = "";
    setSelectedFiles([]);
    setFilePreviews([]);
    setSelectedFile(null);
    setFilePreview(null);
    setUploadProgress(null);
  };

  const contactsList = React.useMemo(() => {
    const list = [];
    const seen = new Set();
    chats?.forEach((c) => {
      c.users?.forEach((u) => {
        if (
          String(u._id) !== String(authUser?._id) &&
          !seen.has(String(u._id))
        ) {
          seen.add(String(u._id));
          list.push(u);
        }
      });
    });
    return list;
  }, [chats, authUser]);

  const handleSendCustomMessage = async (customContent) => {
    if (!customContent?.trim()) return;
    try {
      await sendMessage(customContent.trim(), chatId, []);
      playNotificationSound("send");
      scrollToBottom();
    } catch (error) {
      toast.error(error?.response?.data?.error || "Failed to send");
    }
  };

  const handleDirectSendFile = async (file) => {
    try {
      setIsUploading(true);
      const att = await uploadAttachment(file);
      await sendMessage("", chatId, [att]);
      playNotificationSound("send");
      scrollToBottom();
    } catch (error) {
      toast.error(error?.response?.data?.error || "Failed to send attachment");
    } finally {
      setIsUploading(false);
    }
  };

  const attachmentOptions = [
    {
      id: "document",
      label: "Document",
      icon: <IoDocumentText size={22} className="text-[#a855f7]" />,
      action: () => documentInputRef.current?.click(),
    },
    {
      id: "photos_videos",
      label: "Photos & videos",
      icon: <IoImages size={22} className="text-[#38bdf8]" />,
      action: () => photoVideoInputRef.current?.click(),
    },
    {
      id: "camera",
      label: "Camera",
      icon: <IoCamera size={22} className="text-[#ec4899]" />,
      action: () => setShowCameraModal(true),
    },
    {
      id: "audio",
      label: "Audio",
      icon: <IoHeadset size={22} className="text-[#f97316]" />,
      action: () => setShowAudioModal(true),
    },
    {
      id: "contact",
      label: "Contact",
      icon: <IoPerson size={22} className="text-[#06b6d4]" />,
      action: () => setShowContactModal(true),
    },
    {
      id: "location",
      label: "Location",
      icon: <IoLocation size={22} className="text-[#10b981]" />,
      action: () => setShowLocationModal(true),
    },
    {
      id: "poll",
      label: "Poll",
      icon: <IoBarChart size={22} className="text-[#eab308]" />,
      action: () => setShowPollModal(true),
    },
    {
      id: "event",
      label: "Event",
      icon: <IoCalendar size={22} className="text-[#f43f5e]" />,
      action: () => setShowEventModal(true),
    },
    {
      id: "sticker",
      label: "New sticker",
      icon: <IoSparkles size={22} className="text-[#10b981]" />,
      action: () => setShowStickerModal(true),
    },
  ];

  const chatId = selectedUser?._id;

  // Chat meta
  const chatName = selectedUser?.isGroupChat
    ? selectedUser?.groupName
    : selectedUser?.users?.find((u) => String(u._id) !== String(authUser._id))
        ?.fullName;

  const chatPic = selectedUser?.isGroupChat
    ? selectedUser?.groupAvatar ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(chatName || "G")}&background=7c3aed&color=fff`
    : selectedUser?.users?.find((u) => String(u._id) !== String(authUser._id))
        ?.profilePic;

  const otherUser = !selectedUser?.isGroupChat
    ? selectedUser?.users?.find((u) => String(u._id) !== String(authUser._id))
    : null;

  const isOnline = otherUser
    ? (onlineUsers || []).some((id) => String(id) === String(otherUser._id))
    : false;
  const currentTypers = (typingUsers[chatId] || []).filter(
    (t) => String(t.userId) !== String(authUser?._id)
  );
  const isTyping = currentTypers.length > 0;

  // ── Effects ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (chatId) {
      fetchMessages(chatId, 1);
      markAsRead(chatId);
      socket?.emit("join-chat", chatId);
    }
    return () => {
      if (chatId) socket?.emit("leave-chat", chatId);
    };
  }, [chatId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        attachmentMenuRef.current &&
        !attachmentMenuRef.current.contains(e.target) &&
        !attachmentButtonRef.current?.contains(e.target)
      ) {
        setShowAttachmentMenu(false);
      }
    };
    if (showAttachmentMenu) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showAttachmentMenu]);

  // ── Scroll ────────────────────────────────────────────────────────────────
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleScroll = () => {
    const el = messagesContainerRef.current;
    if (!el) return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollToBottom(distFromBottom > 300);

    // Load more when scrolled to top
    if (el.scrollTop < 60 && messagesPagination.hasMore && !messagesLoading) {
      const prevScrollHeight = el.scrollHeight;
      loadMoreMessages().then(() => {
        // Maintain scroll position
        el.scrollTop = el.scrollHeight - prevScrollHeight;
      });
    }
  };

  // ── Typing ────────────────────────────────────────────────────────────────
  const handleTypingChange = (e) => {
    setContent(e.target.value);
    if (!socket || !chatId) return;

    if (!typing) {
      setTyping(true);
      socket.emit("typing", {
        chatId,
        userId: authUser._id,
        userName: authUser.fullName,
      });
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("stop-typing", { chatId, userId: authUser._id });
      setTyping(false);
    }, 2000);
  };

  // ── File / Attachment ─────────────────────────────────────────────────────
  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const MAX_FILE_SIZE = 15 * 1024 * 1024; // 15 MB
    const validFiles = [];
    const newPreviews = [];

    for (const file of files) {
      if (file.size > MAX_FILE_SIZE) {
        toast.error(`"${file.name}" exceeds 15 MB limit`);
        continue;
      }
      validFiles.push(file);
      if (file.type.startsWith("image/")) {
        newPreviews.push({
          file,
          type: "image",
          url: URL.createObjectURL(file),
          name: file.name,
          size: file.size,
        });
      } else if (file.type.startsWith("video/")) {
        newPreviews.push({
          file,
          type: "video",
          url: URL.createObjectURL(file),
          name: file.name,
          size: file.size,
        });
      } else if (file.type.startsWith("audio/")) {
        newPreviews.push({
          file,
          type: "audio",
          name: file.name,
          size: file.size,
        });
      } else {
        newPreviews.push({
          file,
          type: "document",
          name: file.name,
          size: file.size,
        });
      }
    }

    if (validFiles.length > 0) {
      setSelectedFiles((prev) => [...prev, ...validFiles]);
      setFilePreviews((prev) => [...prev, ...newPreviews]);
      setSelectedFile(validFiles[0]);
      setFilePreview(newPreviews[0]);
    }
  };

  const removeSelectedFile = (index) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    setFilePreviews((prev) => {
      const removed = prev[index];
      if (removed?.url) URL.revokeObjectURL(removed.url);
      const updated = prev.filter((_, i) => i !== index);
      if (updated.length === 0) {
        clearFileInputs();
      } else {
        setSelectedFile(updated[0].file);
        setFilePreview(updated[0]);
      }
      return updated;
    });
  };

  // ── Voice Recording ────────────────────────────────────────────────────────
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, {
          type: "audio/webm",
        });
        const audioFile = new File([audioBlob], `voice_${Date.now()}.webm`, {
          type: "audio/webm",
        });
        setRecordedAudio({
          file: audioFile,
          url: URL.createObjectURL(audioBlob),
        });
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch {
      toast.error("Could not access microphone.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
      setIsRecording(false);
    }
  };

  // ── Send ──────────────────────────────────────────────────────────────────
  const handleSend = async (e) => {
    e?.preventDefault();

    if (isUploading || isSendingRef.current) return;

    if (editingMessage) {
      if (!content.trim()) return;
      try {
        await editMessage(editingMessage._id, content);
        setEditingMessage(null);
        setContent("");
        toast.success("Message edited");
      } catch {
        toast.error("Failed to edit message");
      }
      return;
    }

    if (!content.trim() && !recordedAudio && !selectedFile && selectedFiles.length === 0) return;

    if (selectedFiles.length > 0) {
      for (const f of selectedFiles) {
        if (f.size > 15 * 1024 * 1024) {
          toast.error(`"${f.name}" exceeds 15 MB limit`);
          return;
        }
      }
    } else if (selectedFile) {
      const isImageOrVideo =
        selectedFile.type.startsWith("image/") ||
        selectedFile.type.startsWith("video/");
      if (isImageOrVideo && selectedFile.size > 15 * 1024 * 1024) {
        toast.error("Image and video size must be 15 MB or less");
        return;
      }
    }

    isSendingRef.current = true;
    socket?.emit("stop-typing", { chatId, userId: authUser._id });
    setTyping(false);

    const textToSend = content;
    const currentReplyTo = replyTo;

    // Fast path: for text-only messages, immediately clear input and play sound
    if (!selectedFile && selectedFiles.length === 0 && !recordedAudio) {
      setContent("");
      setReplyTo(null);
      playNotificationSound("send");
      scrollToBottom();
    }

    try {
      setIsUploading(true);
      let attachments = [];

      if (recordedAudio) {
        const att = await uploadAttachment(recordedAudio.file);
        attachments.push(att);
      }

      if (selectedFiles.length > 0) {
        for (let i = 0; i < selectedFiles.length; i++) {
          setUploadProgress({ current: i + 1, total: selectedFiles.length });
          const att = await uploadAttachment(selectedFiles[i]);
          attachments.push(att);
        }
      } else if (selectedFile) {
        const att = await uploadAttachment(selectedFile);
        attachments.push(att);
      }

      await sendMessage(textToSend, chatId, attachments, currentReplyTo);

      if (selectedFiles.length > 0 || selectedFile || recordedAudio) {
        playNotificationSound("send");
        setContent("");
        setRecordedAudio(null);
        setSelectedFile(null);
        setSelectedFiles([]);
        setFilePreview(null);
        setFilePreviews([]);
        setUploadProgress(null);
        setReplyTo(null);
        clearFileInputs();
        scrollToBottom();
      }
      inputRef.current?.focus();
    } catch (error) {
      toast.error(
        error.response?.data?.error || error.message || "Failed to send message",
      );
    } finally {
      setIsUploading(false);
      setUploadProgress(null);
      isSendingRef.current = false;
    }
  };

  // ── Context Menu ──────────────────────────────────────────────────────────
  const handleContextMenu = (e, msg) => {
    e.preventDefault();
    if (msg.isDeleted) return;
    const x = Math.min(e.clientX, window.innerWidth - 220);
    const y = Math.min(e.clientY, window.innerHeight - 300);
    setContextMenu({ x, y, message: msg });
  };

  // ── Message Actions ───────────────────────────────────────────────────────
  const handleReply = (msg) => {
    setReplyTo(msg);
    inputRef.current?.focus();
  };

  const handleEdit = (msg) => {
    setEditingMessage(msg);
    setContent(msg.content);
    inputRef.current?.focus();
  };

  const handleDelete = async (msg, forEveryone) => {
    if (!confirm(forEveryone ? "Delete for everyone?" : "Delete for you?"))
      return;
    try {
      await deleteMessage(msg._id, forEveryone);
      toast.success(forEveryone ? "Deleted for everyone" : "Deleted for you");
    } catch {
      toast.error("Failed to delete message");
    }
  };

  const handleCopy = (msg) => {
    navigator.clipboard.writeText(msg.content || "");
    toast.success("Copied to clipboard");
  };

  const handleStar = async (msg) => {
    await starMessage(msg._id);
    toast.success("Message starred");
  };

  const handleForward = (msg) => {
    // Simple: copy text to clipboard
    navigator.clipboard.writeText(msg.content || "");
    toast.success("Message copied (forward manually)");
  };

  const handleReact = async (messageId, emoji) => {
    await reactToMessage(messageId, emoji);
  };

  // ── Search ────────────────────────────────────────────────────────────────
  const handleSearch = async (q) => {
    if (!q.trim() || !chatId) return setSearchResults([]);
    const results = await searchMessages(chatId, q);
    setSearchResults(Array.isArray(results) ? results : []);
  };

  // ── Emoji ────────────────────────────────────────────────────────────────
  const handleEmojiClick = (emojiData) => {
    setContent((prev) => prev + emojiData.emoji);
    setShowEmojiPicker(false);
    inputRef.current?.focus();
  };

  // ── Group typing label ────────────────────────────────────────────────────
  const onlineSubtitle = () => {
    if (isTyping) return null; // handled separately
    if (selectedUser?.isGroupChat) {
      return `${selectedUser.users?.length || 0} members`;
    }
    if (isOnline) return "online";
    if (otherUser) {
      const ls = otherUser.lastSeen;
      if (ls)
        return `last seen ${new Date(ls).toLocaleString([], { hour: "2-digit", minute: "2-digit", month: "short", day: "numeric" })}`;
    }
    return "offline";
  };

  // ── Date separator logic ──────────────────────────────────────────────────
  const shouldShowDate = (messages, idx) => {
    if (idx === 0) return true;
    const curr = new Date(messages[idx].createdAt);
    const prev = new Date(messages[idx - 1].createdAt);
    return curr.toDateString() !== prev.toDateString();
  };

  return (
    <div className="flex flex-col h-full w-full relative overflow-hidden">
      {/* ── Call overlays ─────────────────────────────────────────────────── */}
      {outgoingCallType === "video" && (
        <VideoCall
          authUser={authUser}
          calleeId={otherUser?._id}
          calleeName={chatName}
          isReceiving={false}
          onEndCall={() => setOutgoingCallType(null)}
        />
      )}
      {outgoingCallType === "audio" && (
        <AudioCall
          authUser={authUser}
          calleeId={otherUser?._id}
          calleeName={chatName}
          isReceiving={false}
          onEndCall={() => setOutgoingCallType(null)}
        />
      )}

      {/* ── Chat Info Panel ──────────────────────────────────────────────── */}
      {showChatInfo && (
        <ChatInfoPanel
          chat={selectedUser}
          onClose={() => setShowChatInfo(false)}
          authUser={authUser}
        />
      )}

      {/* ── Header ───────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-4 py-3 bg-[#060813]/80 backdrop-blur-2xl border-b border-white/[0.08] shadow-lg shadow-black/30 z-10 shrink-0">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="p-2 hover:bg-white/[0.08] rounded-xl text-slate-300 hover:text-white transition-colors md:hidden cursor-pointer"
              aria-label="Back"
            >
              <FiArrowLeft size={20} />
            </button>
          )}
          <button
            onClick={() => setShowChatInfo(true)}
            className="flex items-center gap-3 hover:opacity-90 transition-opacity cursor-pointer text-left"
          >
            <div className="relative">
              <div className="w-10 h-10 rounded-2xl overflow-hidden shrink-0 border border-white/20 bg-slate-900 shadow-md">
                <img
                  src={chatPic || null}
                  alt={chatName}
                  className="w-full h-full object-cover"
                />
              </div>
              {isOnline && !selectedUser?.isGroupChat && (
                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 border-2 border-[#0a0f1d] rounded-full shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
              )}
            </div>
            <div className="text-left">
              <div className="font-bold text-sm text-white leading-tight">
                {chatName}
              </div>
              <div className="text-[11px] leading-tight mt-0.5">
                {isTyping ? (
                  <span className="text-cyan-400 font-semibold">
                    <TypingIndicator
                      typingList={currentTypers}
                      isGroup={selectedUser?.isGroupChat}
                    />
                  </span>
                ) : (
                  <span className={isOnline ? "text-cyan-400 font-medium" : "text-slate-400"}>
                    {onlineSubtitle()}
                  </span>
                )}
              </div>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowSearch(!showSearch)}
            className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 hover:text-white transition-all cursor-pointer"
            title="Search Messages"
          >
            <FiSearch size={17} />
          </button>
          {!selectedUser?.isGroupChat && (
            <>
              <button
                onClick={() => setOutgoingCallType("video")}
                className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 hover:text-white transition-all cursor-pointer"
                title="Video Call"
              >
                <FiVideo size={17} />
              </button>
              <button
                onClick={() => setOutgoingCallType("audio")}
                className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 hover:text-white transition-all cursor-pointer"
                title="Voice Call"
              >
                <FiPhone size={17} />
              </button>
            </>
          )}
          <button
            onClick={() => setShowChatInfo(true)}
            className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 hover:text-white transition-all cursor-pointer"
            title="Chat Info"
          >
            <FiMoreVertical size={17} />
          </button>
        </div>
      </div>

      {/* ── Search Bar ───────────────────────────────────────────────────── */}
      {showSearch && (
        <div className="px-4 py-2.5 bg-[#0c1427]/90 backdrop-blur-xl border-b border-white/10 flex items-center gap-3 shrink-0">
          <FiSearch size={16} className="text-cyan-400 shrink-0" />
          <input
            autoFocus
            type="text"
            placeholder="Search within this conversation..."
            className="flex-1 bg-transparent outline-none text-xs text-white placeholder:text-slate-400"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              handleSearch(e.target.value);
            }}
          />
          <button
            onClick={() => {
              setShowSearch(false);
              setSearchQuery("");
              setSearchResults([]);
            }}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <FiX size={16} />
          </button>
        </div>
      )}

      {/* ── Search Results ────────────────────────────────────────────────── */}
      {showSearch && searchQuery && (
        <div className="absolute top-[4.5rem] left-0 right-0 z-50 glass-panel border-b border-white/15 max-h-64 overflow-y-auto shadow-2xl">
          {searchResults.length > 0 ? (
            searchResults.map((msg) => (
              <div
                key={msg._id}
                className="px-4 py-3 hover:bg-white/[0.06] cursor-pointer border-b border-white/[0.06] transition-colors"
                onClick={() => {
                  const el = document.getElementById(`msg-${msg._id}`);
                  if (el) {
                    el.scrollIntoView({ behavior: "smooth", block: "center" });
                    el.classList.add("ring-2", "ring-cyan-400");
                    setTimeout(
                      () => el.classList.remove("ring-2", "ring-cyan-400"),
                      2000,
                    );
                  }
                  setShowSearch(false);
                }}
              >
                <div className="text-xs text-cyan-400 font-semibold mb-0.5">
                  {msg.sender?.fullName}
                </div>
                <div className="text-sm text-slate-200 truncate">{msg.content}</div>
              </div>
            ))
          ) : (
            <div className="px-4 py-6 text-center text-sm text-slate-400">
              No matching messages found
            </div>
          )}
        </div>
      )}

      {/* ── Messages Area ────────────────────────────────────────────────── */}
      <div
        ref={messagesContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto py-3 space-y-1"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23000000' fill-opacity='0.03'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")",
        }}
      >
        {messagesLoading && (
          <div className="flex flex-col gap-4 py-4 px-4 w-full">
            <div className="chat chat-start opacity-60 animate-pulse w-full">
              <div className="chat-image avatar">
                <div className="w-8 rounded-full bg-base-300"></div>
              </div>
              <div className="chat-bubble bg-base-300/50 w-48 h-10"></div>
            </div>
            <div className="chat chat-end opacity-60 animate-pulse w-full">
              <div className="chat-bubble bg-primary/20 w-64 h-12"></div>
            </div>
            <div className="chat chat-start opacity-60 animate-pulse w-full">
              <div className="chat-image avatar">
                <div className="w-8 rounded-full bg-base-300"></div>
              </div>
              <div className="chat-bubble bg-base-300/50 w-32 h-10"></div>
            </div>
          </div>
        )}

        {!messagesLoading && messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full py-20 text-base-content/40">
            <div className="w-16 h-16 rounded-full bg-base-300/50 flex items-center justify-center mb-4">
              <FiMessageSquare size={28} className="text-base-content/30" />
            </div>
            <p className="text-sm font-medium">No messages yet</p>
            <p className="text-xs mt-1">
              Send a message to start the conversation.
            </p>
          </div>
        )}

        {messages.map((msg, idx) => {
          const isMe = String(msg.sender?._id) === String(authUser._id);
          return (
            <React.Fragment key={msg._id}>
              {shouldShowDate(messages, idx) && (
                <DateSeparator date={msg.createdAt} />
              )}
              <MessageBubble
                msg={msg}
                isMe={isMe}
                isGroup={selectedUser?.isGroupChat}
                authUser={authUser}
                onContextMenu={handleContextMenu}
                onReact={handleReact}
                onMediaClick={(url) => setSelectedMediaUrl(url)}
              />
            </React.Fragment>
          );
        })}

        <div ref={messagesEndRef} />
      </div>

      {/* ── Typing indicator ──────────────────────────────────────────────── */}
      {isTyping && (
        <div className="px-4 py-1 shrink-0">
          <TypingIndicator
            typingList={currentTypers}
            isGroup={selectedUser?.isGroupChat}
          />
        </div>
      )}

      {/* ── Scroll to bottom button ───────────────────────────────────────── */}
      {showScrollToBottom && (
        <button
          onClick={scrollToBottom}
          className="absolute bottom-24 right-4 w-10 h-10 bg-base-100 border border-base-300 shadow-lg rounded-full flex items-center justify-center hover:bg-base-200 transition-colors z-20"
        >
          <FiChevronDown size={20} />
        </button>
      )}

      {/* ── Context Menu ──────────────────────────────────────────────────── */}
      {contextMenu && (
        <MessageContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          message={contextMenu.message}
          isMe={
            String(contextMenu.message.sender?._id) === String(authUser._id)
          }
          onClose={() => setContextMenu(null)}
          onReply={() => handleReply(contextMenu.message)}
          onEdit={() => handleEdit(contextMenu.message)}
          onDelete={(forEveryone) =>
            handleDelete(contextMenu.message, forEveryone)
          }
          onCopy={() => handleCopy(contextMenu.message)}
          onStar={() => handleStar(contextMenu.message)}
          onForward={() => handleForward(contextMenu.message)}
          onInfo={(msg) => setSelectedMessageInfo(msg)}
          onReact={(emoji) => handleReact(contextMenu.message._id, emoji)}
        />
      )}

      {/* ── Composer ─────────────────────────────────────────────────────── */}
      <div className="shrink-0 relative z-40 bg-[#060813]/85 backdrop-blur-2xl border-t border-white/[0.08] p-2.5 sm:p-3.5 pb-[calc(env(safe-area-inset-bottom,0px)+0.5rem)]">
        {/* Edit Banner */}
        {editingMessage && (
          <div className="flex items-center gap-2 px-4 py-2 bg-cyan-500/10 border border-cyan-500/20 rounded-xl mb-2">
            <MdEdit size={16} className="text-cyan-400 shrink-0" />
            <div className="flex-1 min-w-0">
              <span className="text-xs font-semibold text-cyan-300">
                Editing message
              </span>
              <p className="text-xs text-slate-300 truncate">
                {editingMessage.content}
              </p>
            </div>
            <button
              onClick={() => {
                setEditingMessage(null);
                setContent("");
              }}
              className="shrink-0 text-slate-400 hover:text-white cursor-pointer"
            >
              <FiX size={16} />
            </button>
          </div>
        )}

        {/* Reply Banner */}
        {replyTo && !editingMessage && (
          <div className="flex items-center gap-2 px-4 py-2 bg-white/[0.04] border border-white/10 rounded-xl mb-2">
            <MdOutlineReply size={16} className="text-cyan-400 shrink-0" />
            <div className="flex-1 min-w-0 border-l-2 border-cyan-400 pl-2">
              <span className="text-xs font-semibold text-cyan-300 block">
                {replyTo.sender?.fullName}
              </span>
              <p className="text-xs text-slate-300/80 truncate">
                {replyTo.content ||
                  (replyTo.attachments?.length ? "📎 Attachment" : "")}
              </p>
            </div>
            <button onClick={() => setReplyTo(null)} className="shrink-0 text-slate-400 hover:text-white cursor-pointer">
              <FiX size={16} />
            </button>
          </div>
        )}

        {/* File Previews Strip (Multiple or Single) */}
        {filePreviews.length > 0 ? (
          <div className="mb-2 p-2.5 rounded-2xl bg-[#0b101c]/90 border border-white/10 backdrop-blur-xl space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                📎 {filePreviews.length} file{filePreviews.length > 1 ? "s" : ""} selected
              </span>
              <button
                type="button"
                onClick={clearFileInputs}
                className="text-[11px] font-semibold text-rose-400 hover:text-rose-300 transition-colors cursor-pointer"
              >
                Clear all
              </button>
            </div>

            {uploadProgress && (
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-cyan-300 font-medium">
                  <span>Uploading files...</span>
                  <span>{uploadProgress.current} / {uploadProgress.total}</span>
                </div>
                <div className="w-full bg-white/10 rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-cyan-400 to-blue-500 h-1.5 rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.round((uploadProgress.current / uploadProgress.total) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}

            <div className="flex items-center gap-2.5 overflow-x-auto pb-1 max-h-28 scrollbar-thin">
              {filePreviews.map((p, idx) => (
                <div
                  key={idx}
                  className="relative group shrink-0 w-24 h-24 rounded-xl overflow-hidden border border-white/15 bg-black/40 flex flex-col items-center justify-center p-1"
                >
                  {p.type === "image" ? (
                    <img
                      src={p.url}
                      alt={p.name}
                      className="w-full h-full object-cover rounded-lg"
                    />
                  ) : p.type === "video" ? (
                    <div className="flex flex-col items-center justify-center gap-1 text-center p-1">
                      <FiPlay size={20} className="text-cyan-400" />
                      <span className="text-[10px] text-slate-300 truncate w-full font-medium">
                        {p.name}
                      </span>
                    </div>
                  ) : p.type === "audio" ? (
                    <div className="flex flex-col items-center justify-center gap-1 text-center p-1">
                      <IoHeadset size={20} className="text-orange-400" />
                      <span className="text-[10px] text-slate-300 truncate w-full font-medium">
                        {p.name}
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-1 text-center p-1">
                      <IoDocumentText size={20} className="text-purple-400" />
                      <span className="text-[10px] text-slate-300 truncate w-full font-medium">
                        {p.name}
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => removeSelectedFile(idx)}
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600/90 hover:bg-rose-500 text-white flex items-center justify-center shadow-md transition-all hover:scale-110 cursor-pointer"
                    title="Remove"
                  >
                    <FiX size={12} />
                  </button>
                  {p.size && (
                    <span className="absolute bottom-1 left-1 right-1 text-[9px] bg-black/75 text-slate-300 px-1 rounded truncate text-center pointer-events-none">
                      {Math.round(p.size / 1024)} KB
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : filePreview ? (
          <div className="flex items-center gap-3 px-4 py-2 bg-white/[0.04] border border-white/10 rounded-xl mb-2">
            <div className="relative">
              {filePreview.type === "image" ? (
                <img
                  src={filePreview.url}
                  alt="Preview"
                  className="h-14 w-14 rounded-lg object-cover border border-white/15"
                />
              ) : (
                <div className="h-14 w-14 bg-white/[0.06] rounded-lg flex flex-col items-center justify-center gap-1 border border-white/10">
                  <FiPaperclip size={20} className="text-cyan-400" />
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">
                    {filePreview.type}
                  </span>
                </div>
              )}
            </div>
            {filePreview.name && (
              <span className="text-sm truncate max-w-[200px] text-slate-200 font-medium">
                {filePreview.name}
              </span>
            )}
            <button
              onClick={() => {
                setSelectedFile(null);
                setFilePreview(null);
                clearFileInputs();
              }}
              className="ml-auto p-1.5 hover:bg-rose-500/20 text-rose-400 rounded-lg transition-colors cursor-pointer"
            >
              <FiTrash size={16} />
            </button>
          </div>
        ) : null}

        {/* Voice Preview */}
        {recordedAudio && (
          <div className="flex items-center gap-2 px-4 py-2 bg-white/[0.04] border border-white/10 rounded-xl mb-2">
            <CustomAudioPlayer src={recordedAudio.url} />
            <button
              onClick={() => setRecordedAudio(null)}
              className="ml-2 p-1.5 hover:bg-rose-500/20 text-rose-400 rounded-lg transition-colors cursor-pointer"
            >
              <FiTrash size={16} />
            </button>
          </div>
        )}

        {/* Main Input Row */}
        <div className="flex items-center gap-2">
          {/* Emoji */}
          <div className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowEmojiPicker(!showEmojiPicker);
                setShowAttachmentMenu(false);
              }}
              className={`p-2.5 rounded-xl transition-all cursor-pointer ${
                showEmojiPicker
                  ? "bg-gradient-to-tr from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/20"
                  : "text-slate-400 hover:text-white hover:bg-white/[0.08]"
              }`}
              title="Emoji"
            >
              <FiSmile size={20} />
            </button>
            {showEmojiPicker && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="fixed sm:absolute bottom-16 left-2 right-2 sm:left-0 sm:right-auto z-50 max-w-[340px] shadow-2xl rounded-2xl overflow-hidden border border-white/15"
              >
                <EmojiPicker
                  onEmojiClick={handleEmojiClick}
                  theme="auto"
                  height={360}
                  width="100%"
                />
              </div>
            )}
          </div>

          {/* Attachment Menu Popup */}
          <div className="relative">
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              multiple
              accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.zip,.txt"
              onChange={handleFileChange}
            />
            <input
              type="file"
              ref={documentInputRef}
              className="hidden"
              multiple
              accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip,.rar,.csv"
              onChange={handleFileChange}
            />
            <input
              type="file"
              ref={photoVideoInputRef}
              className="hidden"
              multiple
              accept="image/*,video/*"
              onChange={handleFileChange}
            />
            <input
              type="file"
              ref={cameraInputRef}
              className="hidden"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
            />
            <input
              type="file"
              ref={audioInputRef}
              className="hidden"
              multiple
              accept="audio/*"
              onChange={handleFileChange}
            />

            <button
              ref={attachmentButtonRef}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowAttachmentMenu((prev) => !prev);
                setShowEmojiPicker(false);
              }}
              className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all cursor-pointer shrink-0 shadow-md ${
                showAttachmentMenu
                  ? "bg-[#00a3ff] text-white shadow-cyan-500/40 ring-2 ring-cyan-400/50 scale-105"
                  : "bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white shadow-blue-500/25 active:scale-95"
              }`}
              title="Attach File"
            >
              <FiPaperclip size={20} className={showAttachmentMenu ? "rotate-45 transition-transform" : "transition-transform"} />
            </button>

            {/* Popup Menu */}
            {showAttachmentMenu && (
              <div
                ref={attachmentMenuRef}
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-full mb-3 left-0 z-50 w-56 py-2.5 px-1.5 bg-[#0b101c]/95 backdrop-blur-2xl rounded-2xl shadow-2xl border border-white/10 flex flex-col gap-0.5 animate-in fade-in slide-in-from-bottom-2 zoom-in-95 duration-200 select-none"
              >
                {attachmentOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowAttachmentMenu(false);
                      opt.action();
                    }}
                    className="w-full flex items-center gap-3.5 px-3 py-2 rounded-xl hover:bg-white/[0.08] active:bg-white/[0.12] transition-colors cursor-pointer group text-left"
                  >
                    <span className="w-6 h-6 flex items-center justify-center shrink-0 transition-transform group-hover:scale-110">
                      {opt.icon}
                    </span>
                    <span className="text-[14px] font-medium text-slate-100 group-hover:text-white transition-colors">
                      {opt.label}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Text Input */}
          <div className="flex-1 glass-input rounded-2xl px-4 py-2.5 flex items-center min-h-[46px] border border-white/15 focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-500/20 transition-all">
            <input
              ref={inputRef}
              type="text"
              placeholder={
                editingMessage ? "Edit message..." : "Type your message..."
              }
              className="flex-1 bg-transparent outline-none text-sm text-white placeholder:text-slate-400"
              value={content}
              onChange={handleTypingChange}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) handleSend(e);
              }}
            />
          </div>

          {/* Send / Mic */}
          {content.trim() || recordedAudio || selectedFile || selectedFiles.length > 0 ? (
            <button
              type="button"
              onClick={handleSend}
              disabled={isUploading}
              className="w-11 h-11 btn-glow rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-500/30 border border-white/20 transition-all hover:scale-105 active:scale-95 disabled:opacity-50 cursor-pointer shrink-0"
            >
              {isUploading ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <FiSend size={18} className="translate-x-0.5" />
              )}
            </button>
          ) : isRecording ? (
            <button
              type="button"
              onClick={stopRecording}
              className="w-11 h-11 bg-rose-600 hover:bg-rose-500 text-white rounded-2xl flex items-center justify-center animate-pulse shadow-lg shadow-rose-600/40 border border-white/20 cursor-pointer shrink-0"
            >
              <BsStopCircle size={18} />
            </button>
          ) : (
            <button
              type="button"
              onClick={startRecording}
              className="w-11 h-11 bg-gradient-to-tr from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-cyan-500/25 border border-white/20 transition-all hover:scale-105 active:scale-95 cursor-pointer shrink-0"
              title="Record voice note"
            >
              <BsMicFill size={18} />
            </button>
          )}
        </div>
      </div>

      {/* ── Click outside to close emoji / attachment menu ─────────────────── */}
      {(showEmojiPicker || showAttachmentMenu) && (
        <div
          className="fixed inset-0 z-30"
          onClick={() => {
            setShowEmojiPicker(false);
            setShowAttachmentMenu(false);
          }}
        />
      )}

      {/* Attachment Modals */}
      <PollModal
        isOpen={showPollModal}
        onClose={() => setShowPollModal(false)}
        onSendPoll={handleSendCustomMessage}
      />
      <ContactModal
        isOpen={showContactModal}
        onClose={() => setShowContactModal(false)}
        onSendContact={handleSendCustomMessage}
        contacts={contactsList}
      />
      <LocationModal
        isOpen={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        onSendLocation={handleSendCustomMessage}
      />
      <MessageInfoModal
        isOpen={Boolean(selectedMessageInfo)}
        message={selectedMessageInfo}
        onClose={() => setSelectedMessageInfo(null)}
      />
      <EventModal
        isOpen={showEventModal}
        onClose={() => setShowEventModal(false)}
        onSendEvent={handleSendCustomMessage}
      />
      <StickerModal
        isOpen={showStickerModal}
        onClose={() => setShowStickerModal(false)}
        onSendSticker={handleSendCustomMessage}
        onUploadSticker={async (file) => {
          try {
            setIsUploading(true);
            const att = await uploadAttachment(file);
            await sendMessage("", chatId, [att]);
            playNotificationSound("send");
            scrollToBottom();
          } catch {
            toast.error("Failed to send sticker");
          } finally {
            setIsUploading(false);
          }
        }}
      />
      <CameraModal
        isOpen={showCameraModal}
        onClose={() => setShowCameraModal(false)}
        onCapturePhoto={handleDirectSendFile}
        onFallbackPicker={() => cameraInputRef.current?.click()}
      />
      <AudioModal
        isOpen={showAudioModal}
        onClose={() => setShowAudioModal(false)}
        onSendAudio={handleDirectSendFile}
        onUploadAudioFile={handleDirectSendFile}
      />

      {/* Media Viewer Modal */}
      {selectedMediaUrl && (
        <MediaViewerModal
          mediaList={allMedia}
          initialIndex={allMedia.findIndex((m) => m.url === selectedMediaUrl)}
          onClose={() => setSelectedMediaUrl(null)}
        />
      )}

      {/* Media Viewer Modal */}
      {selectedMediaUrl && (
        <MediaViewerModal
          mediaList={allMedia}
          initialIndex={allMedia.findIndex((m) => m.url === selectedMediaUrl)}
          onClose={() => setSelectedMediaUrl(null)}
        />
      )}
    </div>
  );
};

export default Chatting;
