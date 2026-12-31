import type { ReactNode } from "react";
import { EmptyState as KitEmptyState, Spinner } from "@tirbeo/design-tokens/kit";

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon?: ReactNode;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="s-empty">
      {icon ? <div className="s-empty-icon">{icon}</div> : null}
      <h2>{title}</h2>
      {text ? <p>{text}</p> : null}
      {action ? <div className="s-empty-action">{action}</div> : null}
    </div>
  );
}

export { KitEmptyState };

export function PageLoading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2.5 py-16 text-small text-text-3" role="status">
      <Spinner size={18} />
      <span>{label}</span>
    </div>
  );
}

export function PageError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="s-empty">
      <h2>Something went wrong</h2>
      <p>{message}</p>
      {onRetry ? (
        <button type="button" className="s-btn is-secondary" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}
