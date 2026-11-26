export function GrokIcon({
  size = 24,
  weight = "regular",
}: {
  size?: number;
  weight?: "regular" | "bold";
}) {
  const strokeWidth = weight === "bold" ? 2.4 : 1.8;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M8.2 15.8 15.8 8.2" />
    </svg>
  );
}
