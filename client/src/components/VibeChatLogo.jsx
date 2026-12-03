const VibeChatLogo = ({ size = 48, iconOnly = false, className = "" }) => {
  const markSize = size;

  return (
    <div className={`inline-flex items-center ${iconOnly ? "" : "gap-3"} ${className}`}>
      <svg
        width={markSize}
        height={markSize}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="VibeChat"
        role="img"
        className="shrink-0 drop-shadow-[0_8px_18px_rgba(59,130,246,0.28)]"
      >
        <defs>
          <linearGradient id="vc-surface" x1="8" y1="6" x2="58" y2="60" gradientUnits="userSpaceOnUse">
            <stop stopColor="#22D3EE" />
            <stop offset=".46" stopColor="#3B82F6" />
            <stop offset="1" stopColor="#8B5CF6" />
          </linearGradient>
          <linearGradient id="vc-wave" x1="18" y1="24" x2="48" y2="42" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFFFFF" />
            <stop offset="1" stopColor="#DBEAFE" />
          </linearGradient>
          <filter id="vc-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="1.5" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        <rect x="3" y="3" width="58" height="58" rx="18" fill="url(#vc-surface)" />
        <rect x="4.5" y="4.5" width="55" height="55" rx="16.5" stroke="white" strokeOpacity=".24" strokeWidth="3" />
        <path
          d="M17 23.5C17 17.149 22.149 12 28.5 12H38C46.837 12 54 19.163 54 28C54 36.837 46.837 44 38 44H31.6L21.8 51.4C19.95 52.798 17.3 51.458 17.3 49.166V43.18C12.88 40.676 10 36.058 10 30.75C10 27.89 11.1 25.285 12.94 23.33C13.961 22.245 15.428 21.625 17 21.625V23.5Z"
          fill="#0B1020"
          fillOpacity=".20"
        />
        <path
          d="M17.5 27.5C17.5 21.701 22.201 17 28 17H38.5C45.404 17 51 22.596 51 29.5C51 36.404 45.404 42 38.5 42H30.8L21.9 48.9C20.744 49.796 19.1 48.94 19.1 47.47V41.92C14.85 39.72 12 35.35 12 30.37C12 28.06 12.61 25.895 13.66 24.03"
          fill="#0B1020"
          fillOpacity=".28"
        />
        <path
          d="M21.2 30.7C24.1 24.95 27.2 24.95 30.1 30.7C33 36.45 36.1 36.45 39 30.7C41.9 24.95 45 24.95 47.9 30.7"
          stroke="url(#vc-wave)"
          strokeWidth="4"
          strokeLinecap="round"
          filter="url(#vc-glow)"
        />
      </svg>

      {!iconOnly && (
        <div className="flex flex-col leading-none">
          <span className="text-xl font-extrabold tracking-[-0.03em] text-white">
            Vibe<span className="text-cyan-300">Chat</span>
          </span>
          <span className="mt-1 text-[9px] font-bold uppercase tracking-[0.24em] text-slate-400">
            Connect in motion
          </span>
        </div>
      )}
    </div>
  );
};

export default VibeChatLogo;
