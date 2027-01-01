export function BrandMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M18 2L5 7.5V17.2C5 25.4 10.6 31.8 18 34C25.4 31.8 31 25.4 31 17.2V7.5L18 2Z"
        fill="#141C18"
        stroke="#22C55E"
        strokeWidth="2"
      />
      <circle cx="18" cy="17.5" r="7.5" stroke="#F1F5F2" strokeWidth="1.5" strokeOpacity="0.9" />
      <path d="M18 10V25" stroke="#22C55E" strokeWidth="1.6" />
      <path d="M10.8 17.5H25.2" stroke="#F1F5F2" strokeWidth="1.2" strokeOpacity="0.35" />
      <polygon points="18,13.5 21.5,16 20.1,20.2 15.9,20.2 14.5,16" fill="#22C55E" />
    </svg>
  );
}
