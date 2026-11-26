/**
 * The little mark shown next to an account name for affiliations:
 * the Tirbeo monogram, Google's G, or the Government of Nepal emblem.
 * All three render as <img> so they share sizing, alignment and
 * hover behaviour from a single .org-badge rule.
 */
export type OrgKind = "tirbeo" | "google" | "gov";

const MARKS: Record<OrgKind, { src: string; label: string }> = {
  tirbeo: { src: "/brands/tirbeo.png", label: "Tirbeo" },
  google: { src: "/brands/google-g.png", label: "Google" },
  gov: {
    src: "https://upload.wikimedia.org/wikipedia/commons/2/23/Emblem_of_Nepal.svg",
    label: "Nepal Government",
  },
};

export function OrgBadge({ org, size = 18 }: { org: OrgKind; size?: number }) {
  const { src, label } = MARKS[org];
  return (
    <img
      src={src}
      alt={label}
      className={`org-badge org-badge--${org}`}
      width={size}
      height={size}
    />
  );
}
