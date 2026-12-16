interface BrandMarkProps {
  size?: number;
}

export function BrandMark({ size = 28 }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle
        cx="16"
        cy="16"
        r="11"
        stroke="var(--ink-primary)"
        strokeWidth="2.7"
      />
      <path
        d="M22.3 7A11 11 0 0 1 27 16"
        stroke="var(--accent-soft-tone)"
        strokeWidth="2.7"
        strokeLinecap="round"
      />
      <path
        d="M13 11.7C13 10.9 13.9 10.4 14.6 10.8L21.5 15.1C22.2 15.5 22.2 16.5 21.5 16.9L14.6 21.2C13.9 21.6 13 21.1 13 20.3V11.7Z"
        fill="var(--accent)"
      />
    </svg>
  );
}
