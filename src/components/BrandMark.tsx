export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
      className="brand-mark"
    >
      <path
        fill="var(--accent)"
        d="M26 3A20.6 20.6 0 1 0 45 29C31 40 10 20 26 3Z"
      />
      <path
        fill="var(--text)"
        d="M34 4Q35 14 44 15Q35 16 34 26Q33 16 24 15Q33 14 34 4Z"
      />
      <path
        fill="var(--cyan)"
        d="M43 1l1 4 4 1-4 1-1 4-1-4-4-1 4-1z"
      />
    </svg>
  );
}
