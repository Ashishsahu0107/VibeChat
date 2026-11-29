import React, { useState } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import {
  FiMail,
  FiLock,
  FiEye,
  FiEyeOff,
  FiArrowLeft,
  FiCheckCircle,
} from "react-icons/fi";
import toast from "react-hot-toast";
import api from "../config/api";

const ForgotPassword = () => {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [devOtp, setDevOtp] = useState(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const navigate = useNavigate();

  React.useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const validateEmail = (val) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(String(val).trim().toLowerCase());
  };

  const handleSendOtp = async (e) => {
    e?.preventDefault();
    setErrorMessage("");
    if (!email.trim()) return toast.error("Please enter your email");
    if (!validateEmail(email))
      return toast.error("Please enter a valid email address");

    setLoading(true);
    try {
      const res = await api.post("/auth/forgot-password", {
        email: email.trim().toLowerCase(),
      });
      toast.success(res.data.message || "Verification code sent!");
      if (res.data.devOtp) setDevOtp(res.data.devOtp);
      setResendCooldown(60);
      setStep(2);
    } catch (error) {
      const msg =
        error.response?.data?.error ||
        "Failed to send reset code. Please check your network.";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || loading) return;
    setLoading(true);
    try {
      const res = await api.post("/auth/forgot-password", {
        email: email.trim().toLowerCase(),
      });
      toast.success("New verification code sent!");
      if (res.data.devOtp) setDevOtp(res.data.devOtp);
      setResendCooldown(60);
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to resend code");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e?.preventDefault();
    if (!otp.trim()) return toast.error("Please enter the 6-digit code");
    if (otp.trim().length !== 6) return toast.error("Code must be 6 digits");
    if (!newPassword) return toast.error("Please enter new password");
    if (newPassword.length < 6)
      return toast.error("Password must be at least 6 characters");
    if (newPassword !== confirmPassword)
      return toast.error("Passwords do not match");

    setLoading(true);
    try {
      const res = await api.post("/auth/reset-password", {
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
        newPassword,
      });
      toast.success(res.data.message || "Password reset successful!");
      setStep(3);
    } catch (error) {
      toast.error(error.response?.data?.error || "Password reset failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 py-8 relative z-10 font-sans">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[420px] rounded-[32px] glass-card p-7 sm:p-9 relative overflow-hidden text-slate-100 border border-white/15 shadow-[0_30px_90px_rgba(0,0,0,0.7),0_0_50px_rgba(124,58,237,0.18)]"
      >
        {/* Ambient Corner Refraction Glows */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-gradient-to-br from-cyan-500/18 to-purple-600/18 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-gradient-to-tr from-blue-600/18 to-cyan-500/18 rounded-full blur-3xl pointer-events-none" />

        {step === 1 && (
          <div className="relative z-10">
            <div className="text-center mb-5">
              <div className="inline-flex items-center justify-center rounded-2xl bg-gradient-to-tr from-[#2563EB] via-[#7C3AED] to-[#06B6D4] text-white shadow-lg shadow-purple-600/35 border border-white/25 w-14 h-14 mb-3">
                <FiLock size={24} />
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                Forgot Password
              </h2>
              <p className="text-xs sm:text-sm text-slate-300/80 mt-1">
                Enter your registered email to receive a 6-digit verification code.
              </p>
            </div>

            {errorMessage && (
              <div className="bg-rose-500/15 border border-rose-400/30 rounded-2xl p-3 mb-4 text-xs text-rose-300 font-medium text-center leading-relaxed backdrop-blur-md">
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleSendOtp} className="space-y-4">
              <div
                className={`flex items-center gap-3 px-4 py-3.5 rounded-2xl bg-white/[0.04] border text-white transition-all focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-500/20 focus-within:bg-white/[0.07] backdrop-blur-md shadow-inner ${
                  email && !validateEmail(email)
                    ? "border-rose-500/60"
                    : "border-white/12"
                }`}
              >
                <FiMail className="text-slate-400 shrink-0" size={18} />
                <input
                  type="email"
                  className="grow bg-transparent text-sm text-white placeholder:text-slate-400/80 focus:outline-none"
                  placeholder="Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-glow w-full mt-2 py-3.5 rounded-full font-bold text-white shadow-lg transition-all duration-200 active:scale-[0.98] flex items-center justify-center cursor-pointer disabled:opacity-50 text-sm sm:text-base"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  "Send Verification Code"
                )}
              </button>

              <div className="text-center pt-2">
                <Link
                  to="/login"
                  className="text-xs font-semibold text-slate-400 hover:text-cyan-300 transition-colors inline-flex items-center gap-1.5"
                >
                  <FiArrowLeft size={13} /> Back to Login
                </Link>
              </div>
            </form>
          </div>
        )}

        {step === 2 && (
          <div className="relative z-10">
            <button
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-cyan-300 mb-3 transition-colors cursor-pointer"
            >
              <FiArrowLeft size={14} /> Change email
            </button>

            <div className="text-center mb-4">
              <div className="inline-flex items-center justify-center rounded-2xl bg-cyan-500/15 text-cyan-300 border border-cyan-400/30 w-13 h-13 mb-2 shadow-sm">
                <FiLock size={22} />
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                Reset Password
              </h2>
              <p className="text-xs text-slate-300/80 mt-1">
                Code sent to <span className="font-semibold text-cyan-300">{email}</span>
              </p>
            </div>

            {devOtp && (
              <div className="bg-cyan-500/15 border border-cyan-400/30 rounded-2xl p-2.5 mb-3 flex items-center justify-between text-xs backdrop-blur-md">
                <div>
                  <span className="font-semibold text-cyan-300 block text-[11px]">
                    Demo Code:
                  </span>
                  <span className="text-sm font-mono font-bold text-cyan-200 tracking-widest">
                    {devOtp}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setOtp(devOtp)}
                  className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-colors"
                >
                  Auto-Fill
                </button>
              </div>
            )}

            <form onSubmit={handleResetPassword} className="space-y-3">
              <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/[0.04] border border-white/12 text-white focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-500/20 focus-within:bg-white/[0.07] backdrop-blur-md shadow-inner">
                <input
                  type="text"
                  maxLength={6}
                  placeholder="6-Digit Code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="w-full bg-transparent text-sm text-white placeholder:text-slate-400/80 font-mono tracking-widest text-center focus:outline-none"
                  required
                />
              </div>

              <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/[0.04] border border-white/12 text-white focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-500/20 focus-within:bg-white/[0.07] backdrop-blur-md shadow-inner">
                <FiLock className="text-slate-400 shrink-0" size={17} />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="New Password (min 6 chars)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="grow bg-transparent text-sm text-white placeholder:text-slate-400/80 focus:outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  {showPassword ? <FiEyeOff size={15} /> : <FiEye size={15} />}
                </button>
              </div>

              <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/[0.04] border border-white/12 text-white focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-500/20 focus-within:bg-white/[0.07] backdrop-blur-md shadow-inner">
                <FiLock className="text-slate-400 shrink-0" size={17} />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Confirm New Password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="grow bg-transparent text-sm text-white placeholder:text-slate-400/80 focus:outline-none"
                  required
                />
              </div>

              <div className="flex justify-end text-xs">
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resendCooldown > 0 || loading}
                  className="text-cyan-300 hover:text-cyan-200 font-semibold disabled:opacity-50 cursor-pointer transition-colors"
                >
                  {resendCooldown > 0
                    ? `Resend in ${resendCooldown}s`
                    : "Resend Code"}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-glow w-full mt-2 py-3.5 rounded-full font-bold text-white shadow-lg transition-all duration-200 active:scale-[0.98] flex items-center justify-center cursor-pointer disabled:opacity-50 text-sm sm:text-base"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  "Reset Password"
                )}
              </button>
            </form>
          </div>
        )}

        {step === 3 && (
          <div className="text-center py-4 relative z-10">
            <div className="w-16 h-16 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-400/30 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-emerald-500/20">
              <FiCheckCircle size={32} />
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-2">
              Password Reset!
            </h2>
            <p className="text-xs sm:text-sm text-slate-300/80 mb-6">
              Your password has been changed successfully. You can now log in with your new credentials.
            </p>
            <button
              onClick={() => navigate("/login")}
              className="btn-glow w-full py-3.5 rounded-full font-bold text-white shadow-lg transition-all duration-200 cursor-pointer text-sm sm:text-base"
            >
              Sign In Now
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default ForgotPassword;
