export function LexForgeLogo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="LexForge Logo"
      className="shrink-0"
    >
      <rect width="40" height="40" rx="8" fill="#0D162B" stroke="#1E3A8A" strokeWidth="1.2" />
      {/* Legal document folio */}
      <path
        d="M11 9.5C11 8.67157 11.6716 8 12.5 8H22.5L28.5 14V30.5C28.5 31.3284 27.8284 32 27 32H12.5C11.6716 32 11 31.3284 11 30.5V9.5Z"
        fill="#111C38"
        stroke="#3B82F6"
        strokeWidth="1.4"
      />
      <path d="M22.5 8V14H28.5" stroke="#3B82F6" strokeWidth="1.4" strokeLinejoin="round" />
      {/* Interconnected AI nodes inside document */}
      <line x1="15.5" y1="19" x2="24" y2="19" stroke="#60A5FA" strokeWidth="1.2" />
      <line x1="15.5" y1="19" x2="19.75" y2="26.5" stroke="#8B5CF6" strokeWidth="1.2" />
      <line x1="24" y1="19" x2="19.75" y2="26.5" stroke="#8B5CF6" strokeWidth="1.2" />
      <circle cx="15.5" cy="19" r="2.1" fill="#3B82F6" />
      <circle cx="24" cy="19" r="2.1" fill="#60A5FA" />
      <circle cx="19.75" cy="26.5" r="2.3" fill="#8B5CF6" stroke="#E2E8F0" strokeWidth="0.9" />
    </svg>
  );
}
