export function BrandLogo({ size = 48 }: { size?: number }) {
  const height = Math.round(size * 0.68);
  return (
    <svg
      width={size}
      height={height}
      viewBox="0 0 88 60"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="metricia-rib-left" x1="8" y1="52" x2="30" y2="8" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#19A977" />
          <stop offset="100%" stopColor="#3DF0A8" />
        </linearGradient>
        <linearGradient id="metricia-rib-mid-left" x1="27" y1="8" x2="44" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1D9D72" />
          <stop offset="100%" stopColor="#12684C" />
        </linearGradient>
        <linearGradient id="metricia-rib-mid-right" x1="44" y1="40" x2="61" y2="8" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1EA87A" />
          <stop offset="100%" stopColor="#46F4AE" />
        </linearGradient>
        <linearGradient id="metricia-rib-right" x1="58" y1="8" x2="80" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#27CE90" />
          <stop offset="100%" stopColor="#158F65" />
        </linearGradient>
      </defs>

      {/* Folded inner V facets */}
      <path
        d="M27.5 10L44 39.5"
        stroke="url(#metricia-rib-mid-left)"
        strokeWidth="12.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M44 39.5L60.5 10"
        stroke="url(#metricia-rib-mid-right)"
        strokeWidth="12.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Outer ascending/descending ribbon legs */}
      <path
        d="M10 50L27.5 10"
        stroke="url(#metricia-rib-left)"
        strokeWidth="12.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M60.5 10L78 50"
        stroke="url(#metricia-rib-right)"
        strokeWidth="12.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
