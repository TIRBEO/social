import { CheckCircle } from "@phosphor-icons/react";

export function VerifiedBadge({ size = 16 }: { size?: number }) {
  return (
    <CheckCircle
      className="verified"
      weight="fill"
      size={size}
      aria-label="Verified account"
    />
  );
}
