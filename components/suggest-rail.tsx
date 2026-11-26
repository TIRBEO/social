import { useStore } from "@/lib/data/data-provider";
import { useT } from "@/lib/i18n";
import { Avatar } from "@/components/avatar";

export function SuggestRail() {
  const { suggestions, profilesById, me } = useStore();
  const { t } = useT();

  if (!suggestions?.length || !profilesById || !me) return null;

  return (
    <section className="suggest-rail" aria-label={t("rail.suggested")}>
      <h2 className="suggest-rail-title">{t("rail.whoToFollow")}</h2>
      <ul className="suggest-rail-list">
        {suggestions.map((profile: any) => {
          if (!profile) return null;

          return (
            <li key={profile.id} className="suggest-rail-item">
              <Avatar src={profile.avatarUrl} alt="" size={48} mediaId={profile.avatarMediaId} />
              <div className="suggest-rail-identity">
                <span className="suggest-rail-name">{profile.displayName}</span>
                <span className="suggest-rail-handle">@{profile.username}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
