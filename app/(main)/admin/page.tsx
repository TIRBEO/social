"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowClockwise,
  ChartLineUp,
  CheckCircle,
  Flag,
  Heart,
  ListBullets,
  Prohibit,
  ShieldCheck,
  ShieldWarning,
  UserMinus,
  UserPlus,
  UsersThree,
  XCircle,
} from "@phosphor-icons/react";
import { getDataSource, isCurrentUserAdmin } from "@/lib/data";
import { useStore } from "@/lib/data/data-provider";
import type { AuditEntry, Report } from "@/lib/data/types";
import { PageHeader } from "@/components/page-header";
import { Avatar } from "@/components/avatar";
import { RelativeTime } from "@/components/relative-time";
import { EmptyState, PageError, PageLoading } from "@/components/empty-state";
import { useLoad } from "@/components/use-load";
import { useProfiles } from "@/components/use-profiles";

type Tab = "reports" | "users" | "audit";

type AdminUser = Awaited<ReturnType<ReturnType<typeof getDataSource>["adminListUsers"]>>[number];

function actionLabel(action: string) {
  switch (action) {
    case "suspend_user":
      return "Suspended user";
    case "restore_user":
      return "Restored user";
    case "remove_post":
      return "Removed post";
    case "report_actioned":
      return "Actioned report";
    case "report_dismissed":
      return "Dismissed report";
    default:
      return action.replace(/_/g, " ");
  }
}

export default function AdminPage() {
  const { me } = useStore();
  const [checking, setChecking] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [tab, setTab] = useState<Tab>("reports");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        await getDataSource().init();
        if (!alive) return;
        setIsAdmin(isCurrentUserAdmin());
      } catch {
        if (alive) setIsAdmin(false);
      } finally {
        if (alive) setChecking(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const data = useLoad(async () => {
    if (!isAdmin) return null;
    const src = getDataSource();
    const [stats, reports, users, audit] = await Promise.all([
      src.adminStats(),
      src.adminListReports(),
      src.adminListUsers(),
      src.adminAuditLog(),
    ]);
    return { stats, reports, users, audit };
  }, [isAdmin]);

  const reportProfileIds = useMemo(() => {
    if (!data.data) return [] as string[];
    const ids: string[] = [];
    for (const r of data.data.reports) {
      ids.push(r.reporterId);
      if (r.targetType === "account") ids.push(r.targetId);
    }
    for (const entry of data.data.audit) ids.push(entry.actorId);
    return ids;
  }, [data.data]);
  const profiles = useProfiles(reportProfileIds);

  async function reloadAll() {
    await data.reload();
  }

  async function handleReport(report: Report, action: "remove" | "suspend" | "resolve" | "dismiss") {
    if (busyId) return;
    setBusyId(report.id);
    setNotice(null);
    setError(null);
    try {
      const src = getDataSource();
      if (action === "remove") {
        await src.adminRemovePost(report.targetId, report.reason);
        await src.adminResolveReport(report.id, "actioned");
        setNotice("Post removed and report marked as actioned.");
      } else if (action === "suspend") {
        await src.adminSuspendUser(report.targetId);
        await src.adminResolveReport(report.id, "actioned");
        setNotice("Account suspended and report marked as actioned.");
      } else if (action === "resolve") {
        await src.adminResolveReport(report.id, "actioned");
        setNotice("Report marked as actioned.");
      } else {
        await src.adminResolveReport(report.id, "dismissed");
        setNotice("Report dismissed.");
      }
      await reloadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That action could not be completed.");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleSuspend(user: AdminUser) {
    if (busyId) return;
    setBusyId(user.id);
    setNotice(null);
    setError(null);
    try {
      const src = getDataSource();
      if (user.suspendedAt) {
        await src.adminRestoreUser(user.id);
        setNotice(`${user.displayName} was restored.`);
      } else {
        await src.adminSuspendUser(user.id);
        setNotice(`${user.displayName} was suspended.`);
      }
      await reloadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That action could not be completed.");
    } finally {
      setBusyId(null);
    }
  }

  if (checking) {
    return (
      <>
        <PageHeader title="Admin" subtitle="Reports, people and the audit log" back="/settings" />
        <PageLoading label="Checking permissions" />
      </>
    );
  }

  if (!isAdmin) {
    return (
      <>
        <PageHeader title="Admin" subtitle="Reports, people and the audit log" back="/settings" />
        <EmptyState
          icon={<ShieldWarning size={28} />}
          title="Administrators only"
          text="This area is for moderating reports and managing accounts. Your account does not have admin access."
          action={
            <Link href="/settings" className="s-cta">
              Back to settings
            </Link>
          }
        />
      </>
    );
  }

  const stats = data.data?.stats;
  const reports = data.data?.reports ?? [];
  const users = data.data?.users ?? [];
  const audit = data.data?.audit ?? [];

  const visibleReports = [...reports].sort((a, b) => {
    if (a.status !== b.status) return a.status === "open" ? -1 : 1;
    return Date.parse(b.at) - Date.parse(a.at);
  });

  const lower = query.trim().toLowerCase();
  const visibleUsers = users.filter((u) => {
    if (!lower) return true;
    return (
      u.displayName.toLowerCase().includes(lower) ||
      u.username.toLowerCase().includes(lower) ||
      u.email.toLowerCase().includes(lower)
    );
  });

  const statCards = [
    { label: "Total users", value: stats?.totalUsers ?? 0, icon: <UsersThree size={18} /> },
    { label: "Active users", value: stats?.activeUsers ?? 0, icon: <UserPlus size={18} /> },
    { label: "Posts", value: stats?.postsCreated ?? 0, icon: <ChartLineUp size={18} /> },
    { label: "Open reports", value: stats?.pendingReports ?? 0, icon: <Flag size={18} /> },
    { label: "Suspended", value: stats?.suspendedAccounts ?? 0, icon: <UserMinus size={18} /> },
  ];

  const targetName = (report: Report) => {
    if (report.targetType === "post") return `Post ${report.targetId}`;
    if (report.targetType === "account") return profiles[report.targetId]?.displayName ?? report.targetId;
    return `${report.targetType} ${report.targetId}`;
  };

  const reportStatusClass = (status: Report["status"]) =>
    status === "open"
      ? "bg-accent-soft text-accent-text"
      : status === "actioned"
        ? "bg-success/10 text-success-text"
        : "bg-fill text-text-3";

  return (
    <>
      <PageHeader
        title="Admin"
        subtitle="Reports, people and the audit log"
        back="/settings"
        action={
          <button
            type="button"
            className="icon-btn"
            aria-label="Refresh admin data"
            onClick={() => void data.reload()}
          >
            <ArrowClockwise size={18} />
          </button>
        }
      />

      <div className="s-settings-page">
        {data.loading && !data.data ? (
          <PageLoading label="Loading admin data" />
        ) : data.error && !data.data ? (
          <PageError message={data.error} onRetry={() => void data.reload()} />
        ) : (
          <>
            <div className="s-stat-grid mb-5">
              {statCards.map((stat) => (
                <div key={stat.label} className="s-stat-card">
                  <span className="s-stat-icon">{stat.icon}</span>
                  <span className="s-stat-value">{stat.value}</span>
                  <span className="s-stat-label">{stat.label}</span>
                </div>
              ))}
            </div>

            {notice ? (
              <div className="s-notice is-success mb-4" role="status">
                {notice}
              </div>
            ) : null}
            {error ? (
              <div className="s-notice is-error mb-4" role="alert">
                {error}
              </div>
            ) : null}

            <div className="s-tabs mb-4 rounded-xl border border-border" role="tablist" aria-label="Admin sections">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "reports"}
                className={`s-tab${tab === "reports" ? " is-active" : ""}`}
                onClick={() => setTab("reports")}
              >
                Reports{stats?.pendingReports ? ` · ${stats.pendingReports}` : ""}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "users"}
                className={`s-tab${tab === "users" ? " is-active" : ""}`}
                onClick={() => setTab("users")}
              >
                Users
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "audit"}
                className={`s-tab${tab === "audit" ? " is-active" : ""}`}
                onClick={() => setTab("audit")}
              >
                Audit log
              </button>
            </div>

            {tab === "reports" ? (
              visibleReports.length === 0 ? (
                <EmptyState
                  icon={<Flag size={28} />}
                  title="No reports waiting"
                  text="When someone reports a post, comment or account, it will appear here for review."
                />
              ) : (
                <div className="s-card">
                  {visibleReports.map((report) => {
                    const busy = busyId === report.id;
                    const reporter = profiles[report.reporterId];
                    return (
                      <div key={report.id} className="border-b border-divider p-4 last:border-b-0">
                        <div className="flex items-start gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-field text-text-3">
                            <Flag size={18} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-small font-semibold text-fg">
                                {report.reason.replace(/_/g, " ")} · {targetName(report)}
                              </p>
                              <span className={`s-badge ${reportStatusClass(report.status)}`}>
                                {report.status}
                              </span>
                            </div>
                            <p className="mt-1 text-footnote text-text-4">
                              Reported by {reporter?.displayName ?? report.reporterId} ·{" "}
                              <RelativeTime iso={report.at} />
                            </p>
                            {report.details ? (
                              <p className="mt-2 text-small leading-relaxed text-text-2">{report.details}</p>
                            ) : null}

                            {report.status === "open" ? (
                              <div className="mt-3 flex flex-wrap gap-2">
                                {report.targetType === "post" ? (
                                  <button
                                    type="button"
                                    className="s-btn is-danger min-h-9 px-3.5"
                                    disabled={busy}
                                    onClick={() => void handleReport(report, "remove")}
                                  >
                                    <Prohibit size={15} /> Remove post
                                  </button>
                                ) : null}
                                {report.targetType === "account" && report.targetId !== me?.id ? (
                                  <button
                                    type="button"
                                    className="s-btn is-danger min-h-9 px-3.5"
                                    disabled={busy}
                                    onClick={() => void handleReport(report, "suspend")}
                                  >
                                    <UserMinus size={15} /> Suspend account
                                  </button>
                                ) : null}
                                {report.targetType === "comment" ? (
                                  <button
                                    type="button"
                                    className="s-btn min-h-9 px-3.5"
                                    disabled={busy}
                                    onClick={() => void handleReport(report, "resolve")}
                                  >
                                    <CheckCircle size={15} /> Mark actioned
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  className="s-btn is-secondary min-h-9 px-3.5"
                                  disabled={busy}
                                  onClick={() => void handleReport(report, "dismiss")}
                                >
                                  <XCircle size={15} /> Dismiss
                                </button>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : null}

            {tab === "users" ? (
              <>
                <div className="s-search-wrap">
                  <UsersThree className="s-search-icon" />
                  <input
                    className="s-search-input"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search by name, username or email"
                    aria-label="Search users"
                  />
                </div>
                {visibleUsers.length === 0 ? (
                  <EmptyState
                    icon={<UsersThree size={28} />}
                    title="No users match"
                    text="Try a different name, username or email address."
                  />
                ) : (
                  <div className="s-card">
                    {visibleUsers.map((user) => {
                      const suspended = Boolean(user.suspendedAt);
                      const isSelf = user.id === me?.id;
                      const busy = busyId === user.id;
                      return (
                        <div key={user.id} className="s-row-link">
                          <Link href={`/u/${user.username}`} className="shrink-0">
                            <Avatar src={user.avatarUrl} alt="" size={40} mediaId={user.avatarMediaId} />
                          </Link>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate text-small font-semibold text-fg">
                                {user.displayName}
                              </span>
                              {user.verified ? <ShieldCheck size={14} className="text-accent-text" /> : null}
                              {suspended ? <span className="s-badge">Suspended</span> : null}
                              {user.demo ? <span className="s-badge">Demo</span> : null}
                            </span>
                            <span className="block truncate text-footnote text-text-4">
                              @{user.username} · {user.email}
                            </span>
                          </span>
                          {isSelf ? (
                            <span className="text-footnote text-text-4">You</span>
                          ) : (
                            <button
                              type="button"
                              className={`s-btn min-h-9 px-3.5 ${suspended ? "is-secondary" : "is-danger"}`}
                              disabled={busy}
                              onClick={() => void toggleSuspend(user)}
                            >
                              {suspended ? (
                                <>
                                  <Heart size={15} /> Restore
                                </>
                              ) : (
                                <>
                                  <UserMinus size={15} /> Suspend
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : null}

            {tab === "audit" ? (
              audit.length === 0 ? (
                <EmptyState
                  icon={<ListBullets size={28} />}
                  title="No audit entries yet"
                  text="Moderation actions you take will be recorded here with the time and detail."
                />
              ) : (
                <div className="s-card">
                  {audit.map((entry: AuditEntry) => {
                    const actor = profiles[entry.actorId];
                    return (
                      <div key={entry.id} className="s-row-link">
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-field text-text-3">
                          <ListBullets size={18} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-small font-semibold text-fg">
                            {actionLabel(entry.action)}
                          </span>
                          <span className="mt-0.5 block break-words text-footnote text-text-4">
                            {entry.detail} · {actor?.displayName ?? entry.actorId}
                          </span>
                        </span>
                        <span className="shrink-0 text-footnote text-text-4">
                          <RelativeTime iso={entry.at} />
                        </span>
                      </div>
                    );
                  })}
                </div>
              )
            ) : null}
          </>
        )}
      </div>
    </>
  );
}
