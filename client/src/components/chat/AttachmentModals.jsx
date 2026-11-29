import React, { useState, useEffect, useRef } from "react";
import {
  FiX,
  FiPlus,
  FiTrash2,
  FiCalendar,
  FiClock,
  FiMapPin,
  FiUser,
  FiPhone,
  FiMail,
  FiArrowLeft,
  FiCheck,
  FiCheckCircle,
  FiBellOff,
  FiClock as FiDisappearClock,
  FiShare2,
  FiAlertTriangle,
  FiDownload,
  FiShield,
  FiRadio,
  FiCamera,
  FiMic,
  FiFolder,
} from "react-icons/fi";
import { IoBarChart, IoCalendar, IoPerson, IoLocation, IoSparkles, IoCamera, IoHeadset } from "react-icons/io5";
import toast from "react-hot-toast";
import api from "../../config/api";

// ── Screen 55: Create Poll Modal ─────────────────────────────────────────────
export const PollModal = ({ isOpen, onClose, onSendPoll }) => {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", "", ""]);
  const [allowMultiple, setAllowMultiple] = useState(false);

  if (!isOpen) return null;

  const handleAddOption = () => {
    if (options.length < 8) {
      setOptions([...options, ""]);
    }
  };

  const handleRemoveOption = (index) => {
    if (options.length > 2) {
      setOptions(options.filter((_, i) => i !== index));
    }
  };

  const handleOptionChange = (val, index) => {
    const updated = [...options];
    updated[index] = val;
    setOptions(updated);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!question.trim()) return;
    const validOptions = options.map((o) => o.trim()).filter(Boolean);
    if (validOptions.length < 2) return;

    let pollText = `📊 *Poll: ${question.trim()}*\n`;
    validOptions.forEach((opt, idx) => {
      const numEmoji =
        ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣"][idx] || "▫️";
      pollText += `\n${numEmoji} ${opt}`;
    });
    if (allowMultiple) {
      pollText += `\n\n_(Multiple answers allowed)_`;
    }

    onSendPoll(pollText);
    setQuestion("");
    setOptions(["", "", ""]);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[200] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200 font-sans text-white">
      <div className="w-full max-w-sm rounded-[32px] bg-[#12111A] border border-white/10 overflow-hidden shadow-2xl shadow-purple-950/60 animate-in zoom-in-95 duration-200">
        {/* Header (Figma Screen 55) */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#161522]">
          <div className="flex items-center gap-2.5">
            <button
              onClick={onClose}
              className="p-1 hover:bg-white/[0.08] rounded-full text-gray-300 hover:text-white transition-colors cursor-pointer"
            >
              <FiArrowLeft size={18} />
            </button>
            <h3 className="font-bold text-base text-white">Create Poll</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-white/[0.08] rounded-full text-gray-400 hover:text-white transition-colors cursor-pointer"
          >
            <FiX size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div>
            <label className="text-xs font-semibold text-gray-300 block mb-1.5">
              Question
            </label>
            <input
              type="text"
              autoFocus
              required
              placeholder="What should we do?"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white placeholder:text-gray-500 text-xs focus:outline-none focus:border-[#7C3AED]"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-300 block mb-1.5">
              Options
            </label>
            <div className="space-y-2">
              {options.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full border border-gray-500 shrink-0" />
                  <input
                    type="text"
                    placeholder={`Option ${idx + 1}`}
                    className="flex-1 px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-white placeholder:text-gray-500 text-xs focus:outline-none focus:border-[#7C3AED]"
                    value={opt}
                    onChange={(e) => handleOptionChange(e.target.value, idx)}
                  />
                  {options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveOption(idx)}
                      className="p-1.5 text-rose-400 hover:bg-rose-500/15 rounded-lg transition-colors cursor-pointer"
                    >
                      <FiTrash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {options.length < 8 && (
              <button
                type="button"
                onClick={handleAddOption}
                className="mt-3 text-xs font-bold text-purple-400 hover:text-purple-300 flex items-center gap-1.5 cursor-pointer"
              >
                <FiPlus size={14} /> Add Option
              </button>
            )}
          </div>

          <label className="flex items-center gap-3 cursor-pointer py-1 select-none">
            <input
              type="checkbox"
              checked={allowMultiple}
              onChange={(e) => setAllowMultiple(e.target.checked)}
              className="accent-[#7C3AED] w-4 h-4 cursor-pointer"
            />
            <span className="text-xs text-gray-300">Allow multiple answers</span>
          </label>

          <button
            type="submit"
            disabled={!question.trim() || options.filter((o) => o.trim()).length < 2}
            className="w-full py-3 rounded-full font-bold text-white bg-[#7C3AED] hover:bg-[#6D28D9] shadow-lg shadow-purple-600/30 transition-all cursor-pointer disabled:opacity-50 text-xs sm:text-sm mt-2"
          >
            Create Poll
          </button>
        </form>
      </div>
    </div>
  );
};

// ── Screen 53: Share Contact Modal ──────────────────────────────────────────
export const ContactModal = ({
  isOpen,
  onClose,
  onSendContact,
  contacts = [],
}) => {
  const [activeTab, setActiveTab] = useState("app"); // "app" or "manual"
  const [registeredUsers, setRegisteredUsers] = useState([]);
  const [selectedContacts, setSelectedContacts] = useState([]);
  const [search, setSearch] = useState("");
  const [customName, setCustomName] = useState("");
  const [customPhone, setCustomPhone] = useState("");
  const [customEmail, setCustomEmail] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      api
        .get("/users")
        .then((res) => {
          setRegisteredUsers(res.data || []);
        })
        .catch(() => {
          setRegisteredUsers(contacts || []);
        })
        .finally(() => setLoading(false));
    }
  }, [isOpen, contacts]);

  if (!isOpen) return null;

  const displayList = registeredUsers.length > 0 ? registeredUsers : contacts;
  const filtered = displayList.filter(
    (c) =>
      (c.fullName || "").toLowerCase().includes(search.toLowerCase()) ||
      (c.email || "").toLowerCase().includes(search.toLowerCase())
  );

  const toggleSelect = (c) => {
    setSelectedContacts((prev) =>
      prev.find((x) => x._id === c._id)
        ? prev.filter((x) => x._id !== c._id)
        : [...prev, c]
    );
  };

  const handleSendRegistered = () => {
    if (selectedContacts.length === 0) return;
    selectedContacts.forEach((c) => {
      onSendContact(
        `👤 *Contact Card*\n📌 *Name:* ${c.fullName}\n📞 *Phone:* ${c.phone || "Not provided"}\n✉️ *Email:* ${c.email || "N/A"}`
      );
    });
    setSelectedContacts([]);
    onClose();
  };

  const handleSendManual = (e) => {
    e.preventDefault();
    if (!customName.trim()) return;
    onSendContact(
      `👤 *Contact Card*\n📌 *Name:* ${customName.trim()}\n📞 *Phone:* ${customPhone.trim() || "Not provided"}${customEmail.trim() ? `\n✉️ *Email:* ${customEmail.trim()}` : ""}`
    );
    setCustomName("");
    setCustomPhone("");
    setCustomEmail("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[200] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200 font-sans text-white">
      <div className="w-full max-w-sm rounded-[32px] bg-[#0c1322] border border-white/10 overflow-hidden shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-cyan-500/20 text-[#06b6d4] flex items-center justify-center">
              👤
            </span>
            <h3 className="font-bold text-base text-white">Share Contact</h3>
          </div>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-white rounded-full hover:bg-white/10 transition-colors cursor-pointer">
            <FiX size={18} />
          </button>
        </div>

        {/* Tab switch: Contacts vs Manual */}
        <div className="flex bg-white/[0.04] p-1 rounded-2xl border border-white/10">
          <button
            type="button"
            onClick={() => setActiveTab("app")}
            className={`flex-1 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "app" ? "bg-[#06b6d4] text-white shadow-sm" : "text-slate-400 hover:text-white"
            }`}
          >
            Registered Users
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("manual")}
            className={`flex-1 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "manual" ? "bg-[#06b6d4] text-white shadow-sm" : "text-slate-400 hover:text-white"
            }`}
          >
            Enter Contact
          </button>
        </div>

        {activeTab === "app" ? (
          <div className="space-y-3">
            <input
              type="text"
              placeholder="Search by name or email..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white placeholder:text-gray-500 text-xs focus:outline-none focus:border-[#06b6d4]"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
              {loading && (
                <div className="text-center py-6 text-xs text-slate-400">Loading contacts...</div>
              )}
              {!loading && filtered.length === 0 && (
                <div className="text-center py-6 text-xs text-slate-400">No contacts found</div>
              )}
              {filtered.map((c) => {
                const isSelected = selectedContacts.some((x) => x._id === c._id);
                return (
                  <div
                    key={c._id}
                    onClick={() => toggleSelect(c)}
                    className={`flex items-center justify-between p-2.5 rounded-2xl cursor-pointer transition-colors ${
                      isSelected ? "bg-cyan-500/20 border border-cyan-500/40" : "hover:bg-white/[0.05] border border-transparent"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full overflow-hidden bg-slate-800 border border-white/15 shrink-0">
                        <img
                          src={c.profilePic || `https://ui-avatars.com/api/?name=${encodeURIComponent(c.fullName || "U")}&background=0284c7&color=fff`}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">{c.fullName}</div>
                        <div className="text-[10px] text-gray-400 truncate">{c.email || c.phone || "VibeChat user"}</div>
                      </div>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                        isSelected ? "bg-[#06b6d4] text-white shadow-xs" : "border border-gray-600 bg-white/[0.04]"
                      }`}
                    >
                      {isSelected && <FiCheck size={12} strokeWidth={3} />}
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleSendRegistered}
              disabled={selectedContacts.length === 0}
              className="w-full py-3 rounded-full font-bold text-white bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 shadow-lg shadow-cyan-500/20 transition-all cursor-pointer disabled:opacity-50 text-xs sm:text-sm mt-1"
            >
              Share ({selectedContacts.length}) Selected Contact{selectedContacts.length > 1 ? "s" : ""}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSendManual} className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Full Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. John Doe"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white placeholder:text-gray-500 text-xs focus:outline-none focus:border-[#06b6d4]"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Phone Number</label>
              <input
                type="tel"
                placeholder="+91 98765 43210"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white placeholder:text-gray-500 text-xs focus:outline-none focus:border-[#06b6d4]"
                value={customPhone}
                onChange={(e) => setCustomPhone(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Email (Optional)</label>
              <input
                type="email"
                placeholder="john@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white placeholder:text-gray-500 text-xs focus:outline-none focus:border-[#06b6d4]"
                value={customEmail}
                onChange={(e) => setCustomEmail(e.target.value)}
              />
            </div>
            <button
              type="submit"
              disabled={!customName.trim()}
              className="w-full py-3 rounded-full font-bold text-white bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 shadow-lg shadow-cyan-500/20 transition-all cursor-pointer disabled:opacity-50 text-xs sm:text-sm mt-2"
            >
              Share Contact Card
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

// ── Screen 54: Location Sharing Modal ────────────────────────────────────────
export const LocationModal = ({ isOpen, onClose, onSendLocation }) => {
  const [mode, setMode] = useState("live"); // "live" or "current"
  const [coords, setCoords] = useState({ lat: 28.6139, lng: 77.2090, address: "Connaught Place, New Delhi" });
  const [locLoading, setLocLoading] = useState(false);

  React.useEffect(() => {
    if (isOpen && navigator.geolocation) {
      setLocLoading(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(4));
          const lng = Number(pos.coords.longitude.toFixed(4));
          setCoords({
            lat,
            lng,
            address: `${lat}° N, ${lng}° E (Your Current GPS)`,
          });
          setLocLoading(false);
        },
        () => {
          setCoords({ lat: 28.6139, lng: 77.2090, address: "Connaught Place, New Delhi" });
          setLocLoading(false);
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSend = () => {
    const locText = mode === "live"
      ? `📍 *Live Location Sharing*\nLat: ${coords.lat}° N, Lon: ${coords.lng}° E\nhttps://maps.google.com/?q=${coords.lat},${coords.lng}\n_(Updated in real-time for 60 mins)_`
      : `📍 *Current Location*\nLat: ${coords.lat}° N, Lon: ${coords.lng}° E\nhttps://maps.google.com/?q=${coords.lat},${coords.lng}`;
    onSendLocation(locText);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[200] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200 font-sans text-white">
      <div className="w-full max-w-sm rounded-[32px] bg-[#12111A] border border-white/10 overflow-hidden shadow-2xl shadow-purple-950/60 animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#161522]">
          <div className="flex items-center gap-2.5">
            <button onClick={onClose} className="p-1 hover:bg-white/[0.08] rounded-full text-gray-300">
              <FiArrowLeft size={18} />
            </button>
            <h3 className="font-bold text-base text-white">Share Location</h3>
          </div>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-white">
            <FiX size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Map Preview Graphic (Screen 54) */}
          <div className="w-full h-36 rounded-2xl overflow-hidden relative border border-white/15 bg-gradient-to-tr from-emerald-950/40 via-purple-950/30 to-blue-950/40 flex items-center justify-center">
            <div className="absolute inset-0 bg-[radial-gradient(#7c3aed_1px,transparent_1px)] [background-size:16px_16px] opacity-25" />
            <div className="relative flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-[#7C3AED] text-white flex items-center justify-center shadow-lg shadow-purple-600/40 animate-bounce">
                <FiMapPin size={20} />
              </div>
              <span className="text-[10px] font-semibold text-purple-300 mt-1 bg-black/60 px-2 py-0.5 rounded-full">
                {locLoading ? "Locating device..." : coords.address}
              </span>
            </div>
          </div>

          {/* Options */}
          <div className="space-y-2">
            <div
              onClick={() => setMode("live")}
              className={`p-3 rounded-2xl flex items-center justify-between cursor-pointer border transition-colors ${
                mode === "live" ? "bg-[#7C3AED]/15 border-[#7C3AED]/40" : "bg-white/[0.04] border-white/10"
              }`}
            >
              <div>
                <div className="text-xs font-semibold text-white">Share Live Location</div>
                <div className="text-[10px] text-gray-400">Update in real-time</div>
              </div>
              <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                mode === "live" ? "border-[#7C3AED] bg-[#7C3AED]" : "border-gray-500"
              }`}>
                {mode === "live" && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
              </div>
            </div>

            <div
              onClick={() => setMode("current")}
              className={`p-3 rounded-2xl flex items-center justify-between cursor-pointer border transition-colors ${
                mode === "current" ? "bg-[#7C3AED]/15 border-[#7C3AED]/40" : "bg-white/[0.04] border-white/10"
              }`}
            >
              <div>
                <div className="text-xs font-semibold text-white">Share Current Location</div>
                <div className="text-[10px] text-gray-400">Send your current location</div>
              </div>
              <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                mode === "current" ? "border-[#7C3AED] bg-[#7C3AED]" : "border-gray-500"
              }`}>
                {mode === "current" && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
              </div>
            </div>
          </div>

          <button
            onClick={handleSend}
            className="w-full py-3 rounded-full font-bold text-white bg-[#7C3AED] hover:bg-[#6D28D9] shadow-lg shadow-purple-600/30 transition-all cursor-pointer text-xs sm:text-sm"
          >
            Send Location
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Screen 50: Mute & Unmute Modal ──────────────────────────────────────────
export const MuteModal = ({ isOpen, onClose, onMute }) => {
  const [duration, setDuration] = useState("8 Hours");
  const [showNotifications, setShowNotifications] = useState(false);

  if (!isOpen) return null;

  const handleSave = () => {
    onMute({ duration, showNotifications });
    toast.success(`Notifications muted for ${duration}`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[200] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200 font-sans text-white">
      <div className="w-full max-w-sm rounded-[32px] bg-[#12111A] border border-white/10 overflow-hidden shadow-2xl p-6 text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-[#1E1B2E] border border-purple-500/30 text-[#A78BFA] flex items-center justify-center mx-auto">
          <FiBellOff size={24} />
        </div>
        <div>
          <h3 className="font-bold text-lg text-white">Mute Notifications</h3>
          <p className="text-xs text-gray-400 mt-0.5">Other participants will not see that you muted this chat.</p>
        </div>

        <div className="space-y-2 text-left">
          {["8 Hours", "1 Week", "Always"].map((d) => (
            <div
              key={d}
              onClick={() => setDuration(d)}
              className={`p-3 rounded-2xl flex items-center justify-between cursor-pointer border ${
                duration === d ? "bg-[#7C3AED]/20 border-[#7C3AED]/40" : "bg-white/[0.03] border-white/10"
              }`}
            >
              <span className="text-xs font-semibold">{d}</span>
              <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                duration === d ? "border-[#7C3AED] bg-[#7C3AED]" : "border-gray-500"
              }`}>
                {duration === d && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={handleSave}
          className="w-full py-3 rounded-full font-bold text-white bg-[#7C3AED] hover:bg-[#6D28D9] shadow-lg shadow-purple-600/30 transition-all cursor-pointer text-xs sm:text-sm"
        >
          Mute
        </button>
      </div>
    </div>
  );
};

// ── Screen 51: Disappearing Messages Modal ──────────────────────────────────
export const DisappearingMessagesModal = ({ isOpen, onClose, onSave }) => {
  const [timer, setTimer] = useState("Off");

  if (!isOpen) return null;

  const handleSave = () => {
    onSave(timer);
    toast.success(`Disappearing messages set to: ${timer}`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[200] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200 font-sans text-white">
      <div className="w-full max-w-sm rounded-[32px] bg-[#12111A] border border-white/10 overflow-hidden shadow-2xl p-6 text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-[#1E1B2E] border border-purple-500/30 text-[#A78BFA] flex items-center justify-center mx-auto">
          <FiClock size={24} />
        </div>
        <div>
          <h3 className="font-bold text-lg text-white">Disappearing Messages</h3>
          <p className="text-xs text-gray-400 mt-0.5">
            Messages will automatically disappear after the selected time.
          </p>
        </div>

        <div className="space-y-2 text-left">
          {["Off", "24 Hours", "7 Days", "90 Days"].map((t) => (
            <div
              key={t}
              onClick={() => setTimer(t)}
              className={`p-3 rounded-2xl flex items-center justify-between cursor-pointer border ${
                timer === t ? "bg-[#7C3AED]/20 border-[#7C3AED]/40" : "bg-white/[0.03] border-white/10"
              }`}
            >
              <span className="text-xs font-semibold">{t}</span>
              <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                timer === t ? "border-[#7C3AED] bg-[#7C3AED]" : "border-gray-500"
              }`}>
                {timer === t && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={handleSave}
          className="w-full py-3 rounded-full font-bold text-white bg-[#7C3AED] hover:bg-[#6D28D9] shadow-lg shadow-purple-600/30 transition-all cursor-pointer text-xs sm:text-sm"
        >
          Save
        </button>
      </div>
    </div>
  );
};

// ── Screen 58: Export Chat Modal ────────────────────────────────────────────
export const ExportChatModal = ({ isOpen, onClose, onExport }) => {
  const [includeMedia, setIncludeMedia] = useState(false);

  if (!isOpen) return null;

  const handleExport = () => {
    onExport(includeMedia);
    toast.success(includeMedia ? "Exporting chat with media..." : "Exporting chat without media...");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[200] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200 font-sans text-white">
      <div className="w-full max-w-sm rounded-[32px] bg-[#12111A] border border-white/10 overflow-hidden shadow-2xl p-6 text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-[#1E1B2E] border border-purple-500/30 text-[#A78BFA] flex items-center justify-center mx-auto">
          <FiDownload size={24} />
        </div>
        <div>
          <h3 className="font-bold text-lg text-white">Export Chat</h3>
          <p className="text-xs text-gray-400 mt-0.5">Export this chat with or without media files.</p>
        </div>

        <div className="space-y-2 text-left">
          <div
            onClick={() => setIncludeMedia(false)}
            className={`p-3 rounded-2xl flex items-center justify-between cursor-pointer border ${
              !includeMedia ? "bg-[#7C3AED]/20 border-[#7C3AED]/40" : "bg-white/[0.03] border-white/10"
            }`}
          >
            <div>
              <div className="text-xs font-semibold">Without Media</div>
              <div className="text-[10px] text-gray-400">Text only (.txt archive)</div>
            </div>
            <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
              !includeMedia ? "border-[#7C3AED] bg-[#7C3AED]" : "border-gray-500"
            }`}>
              {!includeMedia && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
            </div>
          </div>

          <div
            onClick={() => setIncludeMedia(true)}
            className={`p-3 rounded-2xl flex items-center justify-between cursor-pointer border ${
              includeMedia ? "bg-[#7C3AED]/20 border-[#7C3AED]/40" : "bg-white/[0.03] border-white/10"
            }`}
          >
            <div>
              <div className="text-xs font-semibold">With Media</div>
              <div className="text-[10px] text-gray-400">Includes photos, videos, files (.zip)</div>
            </div>
            <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
              includeMedia ? "border-[#7C3AED] bg-[#7C3AED]" : "border-gray-500"
            }`}>
              {includeMedia && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
            </div>
          </div>
        </div>

        <button
          onClick={handleExport}
          className="w-full py-3 rounded-full font-bold text-white bg-[#7C3AED] hover:bg-[#6D28D9] shadow-lg shadow-purple-600/30 transition-all cursor-pointer text-xs sm:text-sm"
        >
          Export
        </button>
      </div>
    </div>
  );
};

// ── Screen 59: Clear Chat Modal ─────────────────────────────────────────────
export const ClearChatModal = ({ isOpen, onClose, onClear }) => {
  const [deleteMedia, setDeleteMedia] = useState(true);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200 font-sans text-white">
      <div className="w-full max-w-sm rounded-[32px] bg-[#12111A] border border-white/10 overflow-hidden shadow-2xl p-6 text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
          <FiTrash2 size={24} />
        </div>
        <div>
          <h3 className="font-bold text-lg text-white">Clear Chat</h3>
          <p className="text-xs text-gray-400 mt-0.5">This will delete all messages from this chat.</p>
        </div>

        <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-white/[0.04] border border-white/10 cursor-pointer select-none text-left">
          <input
            type="checkbox"
            checked={deleteMedia}
            onChange={(e) => setDeleteMedia(e.target.checked)}
            className="accent-[#7C3AED] w-4 h-4 cursor-pointer"
          />
          <span className="text-xs text-gray-300">Also delete media from this chat</span>
        </label>

        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-full font-semibold text-xs text-gray-300 bg-white/10 hover:bg-white/15 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              onClear(deleteMedia);
              onClose();
            }}
            className="flex-1 py-3 rounded-full font-bold text-xs text-white bg-[#EF4444] hover:bg-[#DC2626] shadow-lg shadow-rose-600/30 transition-all cursor-pointer"
          >
            Clear Chat
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Screen 60: Report & Block Modal ─────────────────────────────────────────
export const ReportBlockModal = ({ isOpen, onClose, userName, onAction }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200 font-sans text-white">
      <div className="w-full max-w-sm rounded-[32px] bg-[#12111A] border border-white/10 overflow-hidden shadow-2xl p-6 text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
          <FiShield size={24} />
        </div>
        <div>
          <h3 className="font-bold text-lg text-white">Report & Block</h3>
          <p className="text-xs text-gray-400 mt-0.5">Manage interactions with {userName || "this user"}.</p>
        </div>

        <div className="space-y-2 text-left text-xs font-semibold">
          <button
            onClick={() => {
              onAction && onAction("report");
              toast.success("User reported for investigation");
              onClose();
            }}
            className="w-full p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition-colors cursor-pointer text-left"
          >
            <div className="text-white">Report</div>
            <div className="text-[10px] text-gray-400 font-normal">Report this user for inappropriate content.</div>
          </button>

          <button
            onClick={() => {
              onAction && onAction("block");
              toast.success("User blocked");
              onClose();
            }}
            className="w-full p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition-colors cursor-pointer text-left text-rose-400"
          >
            <div>Block</div>
            <div className="text-[10px] text-gray-400 font-normal">You won't receive messages or calls from this user.</div>
          </button>

          <button
            onClick={() => {
              onAction && onAction("report_block");
              toast.success("User reported and blocked");
              onClose();
            }}
            className="w-full p-3.5 rounded-2xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 transition-colors cursor-pointer text-left text-rose-300"
          >
            <div>Report & Block</div>
            <div className="text-[10px] text-rose-200/70 font-normal">Report and block this user simultaneously.</div>
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Screen 52: Message Info Modal ───────────────────────────────────────────
export const MessageInfoModal = ({ isOpen, onClose, message }) => {
  if (!isOpen || !message) return null;

  return (
    <div className="fixed inset-0 z-[200] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200 font-sans text-white">
      <div className="w-full max-w-sm rounded-[32px] bg-[#12111A] border border-white/10 overflow-hidden shadow-2xl p-6 text-center space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-white/10">
          <h3 className="font-bold text-base text-white">Message Info</h3>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-white">
            <FiX size={18} />
          </button>
        </div>

        {/* Message bubble preview */}
        <div className="p-3 rounded-2xl bg-[#7C3AED] text-white text-xs text-left">
          {message.content || "Attachment"}
        </div>

        {/* Timestamps */}
        <div className="bg-white/[0.03] rounded-2xl border border-white/10 p-3 space-y-2.5 text-left text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-gray-300">
              <FiCheck className="text-gray-400" />
              <span>Sent</span>
            </div>
            <span className="text-[10px] text-gray-400 font-mono">
              {new Date(message.createdAt || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-gray-300">
              <FiCheckCircle className="text-purple-400" />
              <span>Delivered</span>
            </div>
            <span className="text-[10px] text-gray-400 font-mono">
              {new Date(message.createdAt || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-gray-300">
              <FiCheckCircle className="text-emerald-400" />
              <span>Read</span>
            </div>
            <span className="text-[10px] text-emerald-400 font-mono">
              {new Date(message.createdAt || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-full font-bold text-xs text-white bg-white/10 hover:bg-white/20 transition-colors"
        >
          Close
        </button>
      </div>
    </div>
  );
};

// ── Screen Event Modal ──────────────────────────────────────────────────────
export const EventModal = ({ isOpen, onClose, onSendEvent }) => {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [location, setLocation] = useState("");

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    let eventText = `📅 *Event: ${title.trim()}*\n🗓️ *Date:* ${date}${time ? ` at ${time}` : ""}`;
    if (location.trim()) eventText += `\n📍 *Location:* ${location.trim()}`;
    onSendEvent(eventText);
    setTitle("");
    setDate("");
    setTime("");
    setLocation("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[200] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200 font-sans text-white">
      <div className="w-full max-w-sm rounded-[32px] bg-[#12111A] border border-white/10 overflow-hidden shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-white/10">
          <h3 className="font-bold text-base text-white">Create an Event</h3>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-white">
            <FiX size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            required
            placeholder="Event Title"
            className="w-full px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-white text-xs focus:outline-none focus:border-[#7C3AED]"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            type="date"
            required
            className="w-full px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-white text-xs focus:outline-none focus:border-[#7C3AED]"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <input
            type="time"
            className="w-full px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-white text-xs focus:outline-none focus:border-[#7C3AED]"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
          <input
            type="text"
            placeholder="Location"
            className="w-full px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-white text-xs focus:outline-none focus:border-[#7C3AED]"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-full font-bold text-xs text-white bg-[#7C3AED] hover:bg-[#6D28D9] transition-all cursor-pointer mt-2"
          >
            Send Event
          </button>
        </form>
      </div>
    </div>
  );
};

// ── Screen Sticker Modal ────────────────────────────────────────────────────
export const StickerModal = ({ isOpen, onClose, onSendSticker, onUploadSticker }) => {
  const [customStickerFile, setCustomStickerFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const stickerInputRef = React.useRef(null);

  if (!isOpen) return null;

  const popularStickers = [
    { id: "s1", emoji: "🔥", label: "Fire" },
    { id: "s2", emoji: "✨", label: "Sparkles" },
    { id: "s3", emoji: "🚀", label: "Rocket" },
    { id: "s4", emoji: "🎉", label: "Party" },
    { id: "s5", emoji: "❤️", label: "Love" },
    { id: "s6", emoji: "😎", label: "Cool" },
    { id: "s7", emoji: "💯", label: "100" },
    { id: "s8", emoji: "🙌", label: "Celebrate" },
    { id: "s9", emoji: "👏", label: "Applause" },
    { id: "s10", emoji: "⭐", label: "Star" },
    { id: "s11", emoji: "🥳", label: "Celebrate" },
    { id: "s12", emoji: "⚡", label: "Lightning" },
  ];

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setCustomStickerFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleSendCustom = () => {
    if (customStickerFile) {
      onUploadSticker(customStickerFile);
      setCustomStickerFile(null);
      setPreviewUrl(null);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[200] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200 font-sans text-white">
      <div className="w-full max-w-sm rounded-[32px] bg-[#0c1322] border border-white/15 overflow-hidden shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-emerald-500/20 text-[#10b981] flex items-center justify-center">
              ✨
            </span>
            <h3 className="font-bold text-base text-white">New Sticker</h3>
          </div>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-white rounded-full hover:bg-white/10 transition-colors cursor-pointer">
            <FiX size={18} />
          </button>
        </div>

        {/* Create / Upload Custom Sticker CTA */}
        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-blue-600/15 via-purple-600/15 to-cyan-500/15 border border-white/10 flex flex-col items-center text-center gap-2">
          <input
            type="file"
            ref={stickerInputRef}
            className="hidden"
            accept="image/*"
            onChange={handleFileChange}
          />
          {previewUrl ? (
            <div className="flex flex-col items-center gap-2">
              <img src={previewUrl} alt="Sticker preview" className="w-20 h-20 object-contain rounded-xl drop-shadow-lg" />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => stickerInputRef.current?.click()}
                  className="px-3 py-1 rounded-full text-xs bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={handleSendCustom}
                  className="px-4 py-1 rounded-full text-xs font-bold bg-[#10b981] hover:bg-[#059669] text-white shadow-md shadow-emerald-600/30 cursor-pointer"
                >
                  Send Sticker
                </button>
              </div>
            </div>
          ) : (
            <>
              <span className="text-xs font-semibold text-slate-200">Create a sticker from your device</span>
              <button
                type="button"
                onClick={() => stickerInputRef.current?.click()}
                className="px-4 py-2 rounded-full font-bold text-xs text-white bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 shadow-md shadow-cyan-500/20 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <FiPlus size={14} /> Upload Custom Sticker
              </button>
            </>
          )}
        </div>

        {/* Sticker Pack Grid */}
        <div>
          <span className="text-xs font-semibold text-slate-400 block mb-2">Quick Reaction Stickers</span>
          <div className="grid grid-cols-4 gap-2.5 max-h-48 overflow-y-auto pr-1">
            {popularStickers.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  onSendSticker(`✨ *Sticker:* ${s.emoji} ${s.label}`);
                  onClose();
                }}
                className="flex flex-col items-center justify-center p-3 rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 hover:border-cyan-400/30 transition-all hover:scale-105 active:scale-95 cursor-pointer"
              >
                <span className="text-2xl drop-shadow-md">{s.emoji}</span>
                <span className="text-[10px] text-slate-400 mt-1 font-medium truncate w-full text-center">{s.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// ── Camera Modal (Live Viewfinder & Snapshot Capture) ────────────────────────
export const CameraModal = ({ isOpen, onClose, onCapturePhoto, onFallbackPicker }) => {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [capturedFile, setCapturedFile] = useState(null);
  const [cameraError, setCameraError] = useState(false);
  const [facingMode, setFacingMode] = useState("user");

  const startCamera = async (mode = "user") => {
    setCameraError(false);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(true);
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.warn("Camera access failed:", err);
      setCameraError(true);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setPhotoPreview(null);
      setCapturedFile(null);
      startCamera(facingMode);
    } else {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    }
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [isOpen, facingMode]);

  const handleCapture = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" });
      setCapturedFile(file);
      setPhotoPreview(URL.createObjectURL(blob));
    }, "image/jpeg", 0.9);
  };

  const handleSend = () => {
    if (capturedFile) {
      onCapturePhoto(capturedFile);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200 font-sans text-white">
      <div className="w-full max-w-md rounded-[32px] bg-[#0c1322] border border-white/15 overflow-hidden shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-pink-500/20 text-[#ec4899] flex items-center justify-center">
              📷
            </span>
            <h3 className="font-bold text-base text-white">Camera</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-white rounded-full hover:bg-white/10 transition-colors cursor-pointer"
          >
            <FiX size={18} />
          </button>
        </div>

        {/* Viewfinder or Preview */}
        <div className="relative w-full aspect-4/3 bg-black rounded-2xl overflow-hidden border border-white/10 flex items-center justify-center">
          {photoPreview ? (
            <img src={photoPreview} alt="Captured" className="w-full h-full object-cover" />
          ) : cameraError ? (
            <div className="flex flex-col items-center gap-3 p-6 text-center">
              <span className="text-3xl">📷</span>
              <p className="text-xs text-slate-300">
                Camera access not available or permission denied.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onFallbackPicker && onFallbackPicker();
                }}
                className="px-4 py-2 rounded-full font-bold text-xs text-white bg-gradient-to-r from-blue-600 to-cyan-500 hover:scale-105 transition-all shadow-md cursor-pointer"
              >
                Choose Photo from Device
              </button>
            </div>
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          )}

          {/* Camera flip button */}
          {!photoPreview && !cameraError && (
            <button
              type="button"
              onClick={() => setFacingMode((m) => (m === "user" ? "environment" : "user"))}
              className="absolute top-3 right-3 p-2 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-md transition-all cursor-pointer text-xs"
              title="Flip camera"
            >
              🔄
            </button>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-4 pt-1">
          {photoPreview ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setPhotoPreview(null);
                  setCapturedFile(null);
                  startCamera(facingMode);
                }}
                className="px-5 py-2.5 rounded-full font-semibold text-xs text-slate-300 bg-white/10 hover:bg-white/20 transition-all cursor-pointer"
              >
                Retake
              </button>
              <button
                type="button"
                onClick={handleSend}
                className="px-6 py-2.5 rounded-full font-bold text-xs text-white bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-400 hover:to-rose-500 shadow-lg shadow-pink-500/30 transition-all hover:scale-105 active:scale-95 cursor-pointer"
              >
                Send Photo
              </button>
            </>
          ) : !cameraError ? (
            <button
              type="button"
              onClick={handleCapture}
              className="w-16 h-16 rounded-full border-4 border-white/80 p-1 flex items-center justify-center hover:scale-105 active:scale-95 transition-all shadow-lg cursor-pointer"
            >
              <div className="w-full h-full rounded-full bg-[#ec4899] hover:bg-[#db2777] transition-colors" />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};

// ── Audio Modal (Live Voice Recorder & Audio Picker) ─────────────────────────
export const AudioModal = ({ isOpen, onClose, onSendAudio, onUploadAudioFile }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioUrl, setAudioUrl] = useState(null);
  const [audioBlob, setAudioBlob] = useState(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const timerRef = useRef(null);
  const localAudioInputRef = useRef(null);

  const startRecord = async () => {
    setAudioUrl(null);
    setAudioBlob(null);
    audioChunksRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const file = new File([blob], `voice-${Date.now()}.webm`, { type: "audio/webm" });
        setAudioBlob(file);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      recorder.start(100);
      setIsRecording(true);
      setRecordingTime(0);
      timerRef.current = setInterval(() => {
        setRecordingTime((t) => t + 1);
      }, 1000);
    } catch (err) {
      toast.error("Could not access microphone.");
    }
  };

  const stopRecord = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      clearInterval(timerRef.current);
    }
  };

  const handleSend = () => {
    if (audioBlob) {
      onSendAudio(audioBlob);
      onClose();
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadAudioFile(file);
      onClose();
    }
  };

  useEffect(() => {
    if (!isOpen) {
      if (isRecording) stopRecord();
      setAudioUrl(null);
      setAudioBlob(null);
      setRecordingTime(0);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60).toString().padStart(2, "0");
    const s = (sec % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  return (
    <div className="fixed inset-0 z-[200] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200 font-sans text-white">
      <div className="w-full max-w-sm rounded-[32px] bg-[#0c1322] border border-white/15 overflow-hidden shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-orange-500/20 text-[#f97316] flex items-center justify-center">
              🎧
            </span>
            <h3 className="font-bold text-base text-white">Audio & Voice Note</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-white rounded-full hover:bg-white/10 transition-colors cursor-pointer"
          >
            <FiX size={18} />
          </button>
        </div>

        {/* Live Audio Visualizer / Timer */}
        <div className="p-5 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col items-center justify-center gap-3">
          {isRecording ? (
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center gap-1.5 h-10">
                {[...Array(12)].map((_, i) => (
                  <div
                    key={i}
                    className="w-1.5 bg-gradient-to-t from-orange-500 to-amber-400 rounded-full animate-pulse"
                    style={{
                      height: `${12 + ((i * 7) % 28)}px`,
                      animationDuration: `${0.4 + (i % 4) * 0.2}s`,
                    }}
                  />
                ))}
              </div>
              <span className="font-mono text-lg font-bold text-orange-400">
                {formatTimer(recordingTime)}
              </span>
              <span className="text-[10px] text-slate-400">Recording voice message...</span>
            </div>
          ) : audioUrl ? (
            <div className="w-full flex flex-col items-center gap-2">
              <audio controls src={audioUrl} className="w-full h-10 rounded-lg" />
              <span className="text-[10px] text-emerald-400 font-medium">Recording ready to send</span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1 py-3 text-center">
              <span className="text-3xl">🎙️</span>
              <p className="text-xs text-slate-300 font-medium">Press below to start voice recording</p>
              <p className="text-[10px] text-slate-500">Or choose an audio file from your device</p>
            </div>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex flex-col gap-2">
          {audioUrl ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={startRecord}
                className="flex-1 py-2.5 rounded-full font-semibold text-xs text-slate-300 bg-white/10 hover:bg-white/20 transition-all cursor-pointer"
              >
                Record Again
              </button>
              <button
                type="button"
                onClick={handleSend}
                className="flex-1 py-2.5 rounded-full font-bold text-xs text-white bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 shadow-lg shadow-orange-500/30 transition-all cursor-pointer"
              >
                Send Voice Note
              </button>
            </div>
          ) : isRecording ? (
            <button
              type="button"
              onClick={stopRecord}
              className="w-full py-3 rounded-full font-bold text-xs text-white bg-rose-600 hover:bg-rose-500 shadow-lg shadow-rose-600/30 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              ⏹️ Stop & Review
            </button>
          ) : (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={startRecord}
                className="w-full py-3 rounded-full font-bold text-xs text-white bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 shadow-lg shadow-orange-500/30 transition-all hover:scale-105 active:scale-95 cursor-pointer flex items-center justify-center gap-2"
              >
                🎙️ Start Recording
              </button>

              <input
                type="file"
                ref={localAudioInputRef}
                className="hidden"
                accept="audio/*"
                onChange={handleFileChange}
              />
              <button
                type="button"
                onClick={() => localAudioInputRef.current?.click()}
                className="w-full py-2.5 rounded-full font-semibold text-xs text-slate-300 hover:text-white bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                📁 Choose Audio File from Device
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};