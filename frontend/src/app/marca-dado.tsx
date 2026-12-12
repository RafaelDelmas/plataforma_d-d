export function MarcaDado({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M24 3.5 42 14v20L24 44.5 6 34V14Z" />
      <path d="M24 12 36 33H12Z" />
      <path d="M24 12V3.5" />
      <path d="m36 33 6 1" />
      <path d="m12 33-6 1" />
    </svg>
  );
}
