export function BrandLogo({ size = 38 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="metricia-surface" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#162921" />
          <stop offset="100%" stopColor="#0E141B" />
        </linearGradient>
        <linearGradient id="metricia-pulse" x1="12" y1="45" x2="52" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="55%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <rect
        x="2.5"
        y="2.5"
        width="59"
        height="59"
        rx="16"
        fill="url(#metricia-surface)"
        stroke="#34D399"
        strokeOpacity="0.34"
        strokeWidth="2"
      />
      <path
        d="M14.5 43L23.8 24.5L32 36.8L40.6 19.5L49.5 43"
        stroke="url(#metricia-pulse)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="40.6" cy="19.5" r="3.6" fill="#38BDF8" />
    </svg>
  );
}
