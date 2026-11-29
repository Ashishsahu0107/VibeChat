import React from "react";

/**
 * BackgroundOrbs Component
 * Renders ambient, blurred glowing orbs in a futuristic blue, purple, and cyan gradient palette
 * providing realistic depth and luminous refractions beneath frosted glass cards.
 */
const BackgroundOrbs = () => {
  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
      {/* Electric Cyan Glow - Top Left */}
      <div className="absolute -top-32 -left-32 w-80 sm:w-96 md:w-[540px] h-80 sm:h-96 md:h-[540px] rounded-full bg-[#06B6D4]/14 blur-[110px] sm:blur-[140px] animate-orb-slow" />

      {/* Royal Purple Glow - Top Right */}
      <div className="absolute top-10 -right-24 w-80 sm:w-96 md:w-[560px] h-80 sm:h-96 md:h-[560px] rounded-full bg-[#7C3AED]/16 blur-[120px] sm:blur-[150px] animate-orb-delayed" />

      {/* Deep Sapphire Blue Glow - Center */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[340px] md:w-[620px] h-[340px] md:h-[620px] rounded-full bg-[#2563EB]/12 blur-[130px] sm:blur-[160px]" />

      {/* Vivid Indigo Glow - Bottom Left */}
      <div className="absolute bottom-10 left-1/4 -translate-x-1/2 w-72 sm:w-80 md:w-[480px] h-72 sm:h-80 md:h-[480px] rounded-full bg-[#6D28D9]/15 blur-[110px] sm:blur-[140px] animate-orb-slow" />

      {/* Neon Cyan Accent Glow - Bottom Right */}
      <div className="absolute -bottom-32 -right-28 w-80 sm:w-96 md:w-[520px] h-80 sm:h-96 md:h-[520px] rounded-full bg-[#22D3EE]/13 blur-[110px] sm:blur-[140px] animate-orb-delayed" />

      {/* Subtle Starry Dot Grid for High-Tech Depth */}
      <div className="absolute inset-0 opacity-[0.035] bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:28px_28px]" />
    </div>
  );
};

export default BackgroundOrbs;
