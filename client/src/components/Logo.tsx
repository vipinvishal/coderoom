import { useId } from 'react';

function LogoMark({ size = 36 }: { size?: number }) {
  const raw = useId();
  const uid = raw.replace(/[^a-zA-Z0-9]/g, '_');

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      {/* Aurora glow — blue/violet layer, breathes in */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          borderRadius: '50%',
          background:
            'radial-gradient(ellipse at 38% 38%, rgba(59,130,246,0.85), rgba(139,92,246,0.55) 45%, transparent 72%)',
          filter: `blur(${size * 0.52}px)`,
          transform: 'scale(2.1)',
          animation: 'logoGlowA 3.2s ease-in-out infinite',
        }}
      />
      {/* Aurora glow — pink/violet layer, breathes out */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          borderRadius: '50%',
          background:
            'radial-gradient(ellipse at 65% 65%, rgba(236,72,153,0.65), rgba(139,92,246,0.4) 45%, transparent 72%)',
          filter: `blur(${size * 0.42}px)`,
          transform: 'scale(1.9)',
          animation: 'logoGlowB 3.2s ease-in-out infinite',
          animationDelay: '1.6s',
        }}
      />

      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        className="relative"
        style={{
          filter: `drop-shadow(0 0 ${Math.round(size * 0.22)}px rgba(139,92,246,0.95)) drop-shadow(0 0 ${Math.round(size * 0.08)}px rgba(59,130,246,0.7))`,
        }}
      >
        <defs>
          {/* Animated gradient background: blue → violet → pink → blue */}
          <linearGradient id={`${uid}_bg`} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3b82f6">
              <animate
                attributeName="stop-color"
                values="#3b82f6;#8b5cf6;#ec4899;#3b82f6"
                dur="5s"
                repeatCount="indefinite"
              />
            </stop>
            <stop offset="100%" stopColor="#8b5cf6">
              <animate
                attributeName="stop-color"
                values="#8b5cf6;#ec4899;#3b82f6;#8b5cf6"
                dur="5s"
                repeatCount="indefinite"
              />
            </stop>
          </linearGradient>

          {/* Top-left inner shine */}
          <radialGradient id={`${uid}_hi`} cx="28%" cy="28%" r="52%">
            <stop offset="0%" stopColor="white" stopOpacity="0.28" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>

          {/* Shimmer band sweeping left → right */}
          <linearGradient id={`${uid}_sh`} x1="-40" y1="0" x2="0" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="white" stopOpacity="0" />
            <stop offset="50%" stopColor="white" stopOpacity="0.22" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
            <animate attributeName="x1" values="-40;40;-40" dur="4s" repeatCount="indefinite" />
            <animate attributeName="x2" values="0;80;0" dur="4s" repeatCount="indefinite" />
          </linearGradient>

          <clipPath id={`${uid}_clip`}>
            <rect width="40" height="40" rx="11" />
          </clipPath>
        </defs>

        {/* Rounded background */}
        <rect width="40" height="40" rx="11" fill={`url(#${uid}_bg)`} />
        {/* Inner highlight */}
        <rect width="40" height="40" rx="11" fill={`url(#${uid}_hi)`} />
        {/* Shimmer sweep (clipped) */}
        <rect width="40" height="40" rx="11" fill={`url(#${uid}_sh)`} clipPath={`url(#${uid}_clip)`} />

        {/* </> symbol */}
        {/* < */}
        <path d="M11 13.5L17.5 20L11 26.5" stroke="white" strokeWidth="2.9" strokeLinecap="round" strokeLinejoin="round" />
        {/* / */}
        <line x1="22.5" y1="11.5" x2="17.5" y2="28.5" stroke="white" strokeWidth="2.9" strokeLinecap="round" />
        {/* > */}
        <path d="M29 13.5L22.5 20L29 26.5" stroke="white" strokeWidth="2.9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

interface LogoProps {
  size?: number;
  showWordmark?: boolean;
  wordmarkSize?: string;
  className?: string;
}

export default function Logo({
  size = 36,
  showWordmark = true,
  wordmarkSize = 'text-lg',
  className = '',
}: LogoProps) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} />
      {showWordmark && (
        <span className={`font-black tracking-tight leading-none ${wordmarkSize}`}>
          <span className="text-white">Code</span>
          <span
            className="animate-shimmer bg-gradient-to-r from-blue-400 via-violet-400 to-pink-400 bg-clip-text text-transparent"
            style={{ backgroundSize: '200% auto', animationDuration: '4s' }}
          >
            Room
          </span>
        </span>
      )}
    </div>
  );
}
