interface NeonCodexLogoProps {
  compact?: boolean;
  className?: string;
}

/**
 * Geometric white ribbon/infinity mark inspired directly by the top-left emblem
 * in the reference layout, paired with the "Neon Codex" wordmark.
 */
export function NeonCodexMark({ className = "h-5 w-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3.5 18.5C2.67 18.5 2 17.83 2 17V7C2 6.17 2.67 5.5 3.5 5.5H8.8C9.3 5.5 9.77 5.75 10.05 6.16L18 17.84L25.95 6.16C26.23 5.75 26.7 5.5 27.2 5.5H32.5C33.33 5.5 34 6.17 34 7V17C34 17.83 33.33 18.5 32.5 18.5H27.2C26.7 18.5 26.23 18.25 25.95 17.84L18 6.16L10.05 17.84C9.77 18.25 9.3 18.5 8.8 18.5H3.5Z"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d="M5.5 8.5L11.5 15.5M30.5 8.5L24.5 15.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.35"
      />
    </svg>
  );
}

export function NeonCodexLogo({ compact = false, className = "" }: NeonCodexLogoProps) {
  return (
    <div className={`inline-flex items-center gap-2 text-white select-none ${className}`}>
      <NeonCodexMark className="h-[19px] w-[26px] shrink-0 text-white" />
      {!compact && (
        <div className="flex flex-col leading-tight">
          <span className="font-display text-[17px] font-semibold tracking-[-0.02em] text-white whitespace-nowrap">
            Neon Codex
          </span>
          <span className="mt-0.5 text-[10.5px] font-normal tracking-[0.01em] text-[#8e9297] whitespace-nowrap">
            made by Hassan Raza
          </span>
        </div>
      )}
    </div>
  );
}
