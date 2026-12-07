export function ClassGateLogo({
  size = 40,
  inverted = false,
}: {
  size?: number;
  inverted?: boolean;
}) {
  return (
    <span
      className={
        inverted
          ? "inline-flex shrink-0 items-center justify-center rounded-[12px] bg-[#2D5BEF] text-white shadow-sm"
          : "inline-flex shrink-0 items-center justify-center rounded-[12px] bg-white text-[#2D5BEF] shadow-sm"
      }
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        width={Math.round(size * 0.55)}
        height={Math.round(size * 0.55)}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
        <path d="M9 15c.8.8 1.8 1.2 3 1.2s2.2-.4 3-1.2" />
      </svg>
    </span>
  );
}
