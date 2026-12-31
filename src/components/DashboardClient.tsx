"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  NOTIFICATION_DESCRIPTIONS,
  NOTIFICATION_LABELS,
  NOTIFICATION_TYPES,
  type EmailJobStatus,
  type NotificationType,
} from "@/modules/notifications/constants";
import type {
  EmailJobDto,
  InAppNotificationDto,
  StatsDto,
  TeamDto,
  UserDto,
} from "@/lib/types";

function formatTimestamp(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString();
}

function statusBadgeClass(status: EmailJobStatus): string {
  if (status === "sent") return "badge badge-sent";
  if (status === "failed") return "badge badge-failed";
  return "badge badge-queued";
}

export function DashboardClient() {
  const [users, setUsers] = useState<UserDto[]>([]);
  const [teams, setTeams] = useState<TeamDto[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedTeamId, setSelectedTeamId] = useState<string>("");

  const [notifications, setNotifications] = useState<InAppNotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [emailJobs, setEmailJobs] = useState<EmailJobDto[]>([]);
  const [jobStatusFilter, setJobStatusFilter] = useState<"all" | EmailJobStatus>("all");
  const [stats, setStats] = useState<StatsDto | null>(null);

  const [simulateFailure, setSimulateFailure] = useState<boolean>(false);
  const [failureReason, setFailureReason] = useState<string>(
    "Simulated SMTP 550: Mailbox rejected",
  );
  const [processImmediately, setProcessImmediately] = useState<boolean>(false);
  const [maxAttempts, setMaxAttempts] = useState<number>(3);
  const [batchSimulateFailure, setBatchSimulateFailure] = useState<boolean>(false);
  const [eventName, setEventName] = useState<string>("Algorithmic Showdown");

  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [previewJob, setPreviewJob] = useState<EmailJobDto | null>(null);
  const [previewMode, setPreviewMode] = useState<"html" | "text">("html");

  const [loading, setLoading] = useState<boolean>(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const loadData = useCallback(
    async (userId: string, statusFilter: "all" | EmailJobStatus) => {
      const notifParams = new URLSearchParams({ limit: "25" });
      if (userId) notifParams.set("userId", userId);

      const jobsParams = new URLSearchParams({ limit: "50" });
      if (statusFilter !== "all") jobsParams.set("status", statusFilter);

      const statsParams = new URLSearchParams();
      if (userId) statsParams.set("userId", userId);

      const [notifRes, jobsRes, statsRes] = await Promise.all([
        fetch(`/api/notifications?${notifParams.toString()}`, { cache: "no-store" }),
        fetch(`/api/email-jobs?${jobsParams.toString()}`, { cache: "no-store" }),
        fetch(`/api/stats?${statsParams.toString()}`, { cache: "no-store" }),
      ]);

      if (!notifRes.ok || !jobsRes.ok || !statsRes.ok) {
        const failed = [notifRes, jobsRes, statsRes].find((r) => !r.ok);
        const body = await failed?.json().catch(() => null);
        throw new Error(
          body?.error?.message ??
            "Failed to load dashboard data. Verify PostgreSQL is running, migrated, and seeded.",
        );
      }

      const [notifData, jobsData, statsData] = await Promise.all([
        notifRes.json() as Promise<{
          notifications: InAppNotificationDto[];
          unreadCount: number;
        }>,
        jobsRes.json() as Promise<{ jobs: EmailJobDto[] }>,
        statsRes.json() as Promise<StatsDto>,
      ]);

      setNotifications(notifData.notifications);
      setUnreadCount(notifData.unreadCount);
      setEmailJobs(jobsData.jobs);
      setStats(statsData);
    },
    [],
  );

  const initialize = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/users", { cache: "no-store" });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(
          body?.error?.message ??
            "Unable to load synthetic users. Confirm PostgreSQL is running and migrations/seed were applied.",
        );
      }
      const data = (await res.json()) as { users: UserDto[]; teams: TeamDto[] };
      setUsers(data.users);
      setTeams(data.teams);

      const initialUserId = data.users[0]?.id ?? "";
      const initialTeamId = data.teams[0]?.id ?? "";
      setSelectedUserId((prev) => prev || initialUserId);
      setSelectedTeamId((prev) => prev || initialTeamId);

      await loadData(initialUserId, jobStatusFilter);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to initialize dashboard.");
    } finally {
      setLoading(false);
    }
  }, [jobStatusFilter, loadData]);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  async function refreshCurrent(
    nextUserId = selectedUserId,
    nextFilter = jobStatusFilter,
  ) {
    try {
      await loadData(nextUserId, nextFilter);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to refresh data.");
    }
  }

  async function handleUserChange(nextUserId: string) {
    setSelectedUserId(nextUserId);
    setErrorMessage(null);
    await refreshCurrent(nextUserId, jobStatusFilter);
  }

  async function handleStatusFilterChange(nextFilter: "all" | EmailJobStatus) {
    setJobStatusFilter(nextFilter);
    setErrorMessage(null);
    await refreshCurrent(selectedUserId, nextFilter);
  }

  async function handleTrigger(type: NotificationType) {
    if (!selectedUserId) {
      setErrorMessage("Select a dummy user before triggering a notification.");
      return;
    }

    setBusyAction(`trigger:${type}`);
    setErrorMessage(null);
    setBannerMessage(null);

    try {
      const payload: Record<string, unknown> = {
        type,
        userId: selectedUserId,
        simulateFailure,
        maxAttempts,
        processImmediately,
      };
      if (simulateFailure && failureReason.trim()) {
        payload.failureReason = failureReason.trim();
      }
      if (selectedTeamId && (type === "team_invitation" || type === "team_invitation_accepted" || type === "registration_confirmation" || type === "result_announcement")) {
        payload.teamId = selectedTeamId;
      }
      if (eventName.trim() && (type === "team_invitation" || type === "registration_confirmation" || type === "deadline_reminder" || type === "result_announcement")) {
        payload.eventName = eventName.trim();
      }

      const res = await fetch("/api/notifications/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = await res.json();
      if (!res.ok) {
        throw new Error(body?.error?.message ?? "Failed to trigger notification.");
      }

      const jobStatus = body.emailJob?.status ?? "queued";
      setBannerMessage(
        `Triggered "${NOTIFICATION_LABELS[type]}" — inbox item created, email job is ${jobStatus.toUpperCase()}.`,
      );
      await refreshCurrent();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to trigger notification.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleProcessQueued() {
    setBusyAction("process");
    setErrorMessage(null);
    setBannerMessage(null);

    try {
      const payload: Record<string, unknown> = { limit: 25 };
      if (batchSimulateFailure) {
        payload.simulateFailure = true;
        payload.failureReason = failureReason.trim() || "Simulated batch outage (HTTP 503)";
      }

      const res = await fetch("/api/email-jobs/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = await res.json();
      if (!res.ok) {
        throw new Error(body?.error?.message ?? "Failed to process queued jobs.");
      }

      setBannerMessage(
        `Processed ${body.processed} queued job(s): ${body.sent} sent, ${body.failed} failed${body.skipped ? `, ${body.skipped} skipped` : ""}.`,
      );
      await refreshCurrent();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to process queued jobs.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRetry(jobId: string, overrideSimulateFailure?: boolean) {
    setBusyAction(`retry:${jobId}`);
    setErrorMessage(null);
    setBannerMessage(null);

    try {
      const payload: Record<string, unknown> = {};
      if (overrideSimulateFailure !== undefined) {
        payload.simulateFailure = overrideSimulateFailure;
        if (overrideSimulateFailure && failureReason.trim()) {
          payload.failureReason = failureReason.trim();
        }
      }

      const res = await fetch(`/api/email-jobs/${jobId}/retry`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = await res.json();
      if (!res.ok) {
        throw new Error(body?.error?.message ?? "Failed to retry email job.");
      }

      setBannerMessage(
        `Retry finished — job is now ${body.job.status.toUpperCase()} (${body.job.attemptCount}/${body.job.maxAttempts} attempts).`,
      );
      await refreshCurrent();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to retry email job.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleMarkRead(notificationId: string) {
    setBusyAction(`read:${notificationId}`);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/notifications/${notificationId}/read`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: selectedUserId || undefined }),
      });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body?.error?.message ?? "Failed to mark notification read.");
      }
      await refreshCurrent();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to mark notification read.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleMarkAllRead() {
    if (!selectedUserId) return;
    setBusyAction("read-all");
    setErrorMessage(null);
    try {
      const res = await fetch("/api/notifications/read-all", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: selectedUserId }),
      });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body?.error?.message ?? "Failed to mark all notifications read.");
      }
      setBannerMessage(`Marked ${body.updatedCount} notification(s) as read.`);
      await refreshCurrent();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to mark all read.");
    } finally {
      setBusyAction(null);
    }
  }

  const selectedUser = users.find((u) => u.id === selectedUserId) ?? null;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Notification &amp; Email Testing Dashboard</h1>
          <p className="page-subtitle">
            Synthetic users and simulated email delivery only. Provider:{" "}
            <span className="mono">{stats?.provider ?? "mock"}</span>
          </p>
        </div>

        <div className="toolbar">
          <label className="field">
            <span>Active dummy user</span>
            <select
              aria-label="Active dummy user"
              value={selectedUserId}
              onChange={(e) => void handleUserChange(e.target.value)}
              disabled={users.length === 0}
            >
              {users.length === 0 ? (
                <option value="">No users found</option>
              ) : (
                users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.fullName} — {user.email}
                  </option>
                ))
              )}
            </select>
          </label>
          <button
            type="button"
            className="btn"
            style={{ marginTop: 18 }}
            onClick={() => void refreshCurrent()}
            disabled={loading}
          >
            Refresh
          </button>
        </div>
      </div>

      {errorMessage ? (
        <div className="alert alert-error" role="alert">
          <strong>Error:</strong> {errorMessage}
        </div>
      ) : null}

      {bannerMessage ? (
        <div className="alert alert-success" role="status">
          {bannerMessage}
        </div>
      ) : null}

      {!loading && users.length === 0 && !errorMessage ? (
        <div className="alert alert-info">
          No synthetic users exist yet. Run <code>npm run db:migrate</code> and{" "}
          <code>npm run db:seed</code> to populate demo data.
        </div>
      ) : null}

      {/* Live delivery statistics */}
      <section aria-label="Delivery statistics" className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Jobs</div>
          <div className="stat-value">{stats?.email.totalJobs ?? 0}</div>
          <div className="stat-hint">{stats?.email.totalAttempts ?? 0} total attempts</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Queued</div>
          <div className="stat-value" style={{ color: "var(--warning)" }}>
            {stats?.email.queued ?? 0}
          </div>
          <div className="stat-hint">Awaiting processor run</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Sent</div>
          <div className="stat-value" style={{ color: "var(--success)" }}>
            {stats?.email.sent ?? 0}
          </div>
          <div className="stat-hint">Simulated mock deliveries</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Failed</div>
          <div className="stat-value" style={{ color: "var(--danger)" }}>
            {stats?.email.failed ?? 0}
          </div>
          <div className="stat-hint">
            {stats?.email.exhaustedRetries ?? 0} at retry limit
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Success Rate</div>
          <div className="stat-value">{stats?.email.deliverySuccessRate ?? 0}%</div>
          <div className="stat-hint">
            {stats?.email.failedAttempts ?? 0} failed attempt(s)
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">User Inbox</div>
          <div className="stat-value">{stats?.inbox.unread ?? 0}</div>
          <div className="stat-hint">
            Unread of {stats?.inbox.total ?? 0} total
          </div>
        </div>
      </section>

      <div className="grid-2">
        {/* Trigger controls */}
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Trigger Notification Flows</h2>
            <span className="card-meta">
              Target: {selectedUser?.fullName ?? "None selected"}
            </span>
          </div>

          <div className="form-row">
            <label className="field">
              <span>Team (for team/event flows)</span>
              <select
                value={selectedTeamId}
                onChange={(e) => setSelectedTeamId(e.target.value)}
              >
                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name} ({team.code})
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Event name</span>
              <input
                type="text"
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                placeholder="Algorithmic Showdown"
              />
            </label>

            <label className="field">
              <span>Max attempts</span>
              <input
                type="number"
                min={1}
                max={10}
                value={maxAttempts}
                onChange={(e) =>
                  setMaxAttempts(Math.min(10, Math.max(1, Number(e.target.value) || 3)))
                }
              />
            </label>
          </div>

          <div className="form-row">
            <label className="field-inline">
              <input
                type="checkbox"
                checked={simulateFailure}
                onChange={(e) => setSimulateFailure(e.target.checked)}
              />
              <span>Simulate email failure on send</span>
            </label>

            <label className="field-inline">
              <input
                type="checkbox"
                checked={processImmediately}
                onChange={(e) => setProcessImmediately(e.target.checked)}
              />
              <span>Process immediately after queueing</span>
            </label>
          </div>

          {simulateFailure ? (
            <div className="form-row">
              <label className="field" style={{ flex: 1 }}>
                <span>Simulated failure reason</span>
                <input
                  type="text"
                  style={{ width: "100%" }}
                  value={failureReason}
                  onChange={(e) => setFailureReason(e.target.value)}
                />
              </label>
            </div>
          ) : null}

          <div className="trigger-grid">
            {NOTIFICATION_TYPES.map((type) => (
              <div key={type} className="trigger-item">
                <div>
                  <p className="trigger-item-title">{NOTIFICATION_LABELS[type]}</p>
                  <p className="trigger-item-desc">{NOTIFICATION_DESCRIPTIONS[type]}</p>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!selectedUserId || busyAction !== null}
                  onClick={() => void handleTrigger(type)}
                >
                  {busyAction === `trigger:${type}` ? "Sending..." : "Trigger"}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Inbox preview */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                In-App Inbox{" "}
                <span className="badge badge-info">{unreadCount} unread</span>
              </h2>
              <span className="card-meta">
                Showing notifications for {selectedUser?.fullName ?? "selected user"}
              </span>
            </div>
            <div className="toolbar">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => void handleMarkAllRead()}
                disabled={!selectedUserId || unreadCount === 0 || busyAction !== null}
              >
                Mark all read
              </button>
              <Link href="/inbox" className="btn btn-sm">
                Full inbox
              </Link>
            </div>
          </div>

          {notifications.length === 0 ? (
            <div className="empty-state">No notifications for this user yet.</div>
          ) : (
            <div className="notification-list">
              {notifications.slice(0, 6).map((item) => (
                <article
                  key={item.id}
                  className={`notification-item${item.isRead ? "" : " unread"}`}
                >
                  <div>
                    <h3 className="notification-title">{item.title}</h3>
                    <p className="notification-message">{item.message}</p>
                    <div className="notification-meta">
                      <span className="badge badge-neutral">
                        {NOTIFICATION_LABELS[item.type]}
                      </span>
                      <span>{item.isRead ? "Read" : "Unread"}</span>
                      <span>{formatTimestamp(item.createdAt)}</span>
                    </div>
                  </div>
                  {!item.isRead ? (
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={busyAction !== null}
                      onClick={() => void handleMarkRead(item.id)}
                    >
                      Mark read
                    </button>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Email jobs queue table */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Email Jobs Queue &amp; Delivery Attempts</h2>
            <span className="card-meta">
              Process queued mock jobs, inspect failures, preview rendered HTML/text, and test retry limits.
            </span>
          </div>

          <div className="toolbar">
            <select
              aria-label="Filter email jobs by status"
              value={jobStatusFilter}
              onChange={(e) =>
                void handleStatusFilterChange(e.target.value as "all" | EmailJobStatus)
              }
            >
              <option value="all">All statuses</option>
              <option value="queued">Queued only</option>
              <option value="sent">Sent only</option>
              <option value="failed">Failed only</option>
            </select>

            <label className="field-inline">
              <input
                type="checkbox"
                checked={batchSimulateFailure}
                onChange={(e) => setBatchSimulateFailure(e.target.checked)}
              />
              <span>Fail batch</span>
            </label>

            <button
              type="button"
              className="btn btn-primary"
              disabled={busyAction !== null}
              onClick={() => void handleProcessQueued()}
            >
              {busyAction === "process" ? "Processing..." : "Process Queued Jobs"}
            </button>
          </div>
        </div>

        {emailJobs.length === 0 ? (
          <div className="empty-state">No email jobs match this filter.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Recipient &amp; Type</th>
                  <th>Subject &amp; Preview</th>
                  <th>Status</th>
                  <th>Attempts</th>
                  <th>Error / Message ID</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {emailJobs.map((job) => {
                  const exhausted = job.attemptCount >= job.maxAttempts;
                  const canRetry = job.status === "failed" && !exhausted;
                  const isExpanded = expandedJobId === job.id;

                  return (
                    <tr key={job.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{job.recipientName}</div>
                        <div className="mono" style={{ color: "var(--text-subtle)" }}>
                          {job.recipientEmail}
                        </div>
                        <div style={{ marginTop: 4 }}>
                          <span className="badge badge-neutral">
                            {NOTIFICATION_LABELS[job.type]}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{job.subject}</div>
                        <div style={{ marginTop: 6, display: "flex", gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => {
                              setPreviewJob(job);
                              setPreviewMode("html");
                            }}
                          >
                            Preview Email
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => setExpandedJobId(isExpanded ? null : job.id)}
                          >
                            {isExpanded
                              ? "Hide History"
                              : `History (${job.attempts.length})`}
                          </button>
                        </div>
                        {isExpanded ? (
                          <div className="attempts-box">
                            {job.attempts.length === 0 ? (
                              <span>No delivery attempts yet.</span>
                            ) : (
                              job.attempts.map((attempt) => (
                                <div key={attempt.id} className="attempt-row">
                                  <span className="mono">#{attempt.attemptNumber}</span>
                                  <span
                                    className={
                                      attempt.status === "sent"
                                        ? "badge badge-sent"
                                        : "badge badge-failed"
                                    }
                                  >
                                    {attempt.status}
                                  </span>
                                  <span>{attempt.provider}</span>
                                  <span>{attempt.durationMs}ms</span>
                                  <span className="mono">
                                    {attempt.errorMessage ?? attempt.providerMessageId ?? "—"}
                                  </span>
                                </div>
                              ))
                            )}
                          </div>
                        ) : null}
                      </td>
                      <td>
                        <span className={statusBadgeClass(job.status)}>{job.status}</span>
                        {job.simulateFailure && job.status === "queued" ? (
                          <div style={{ marginTop: 4 }}>
                            <span className="badge badge-failed">Will Fail</span>
                          </div>
                        ) : null}
                      </td>
                      <td className="mono">
                        {job.attemptCount} / {job.maxAttempts}
                      </td>
                      <td style={{ maxWidth: 260 }}>
                        {job.lastError ? (
                          <span style={{ color: "var(--danger)" }}>{job.lastError}</span>
                        ) : job.providerMessageId ? (
                          <span className="mono" style={{ color: "var(--success)" }}>
                            {job.providerMessageId}
                          </span>
                        ) : (
                          <span style={{ color: "var(--text-subtle)" }}>Pending</span>
                        )}
                      </td>
                      <td>
                        {canRetry ? (
                          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              disabled={busyAction !== null}
                              onClick={() => void handleRetry(job.id, false)}
                            >
                              Retry (Succeed)
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              disabled={busyAction !== null}
                              onClick={() => void handleRetry(job.id, true)}
                            >
                              Retry (Fail)
                            </button>
                          </div>
                        ) : job.status === "failed" && exhausted ? (
                          <span className="badge badge-failed">Limit Reached</span>
                        ) : job.status === "queued" ? (
                          <span className="card-meta">Use Process button</span>
                        ) : (
                          <span className="card-meta">Delivered</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Email preview modal */}
      {previewJob ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Email template preview"
          onClick={() => setPreviewJob(null)}
        >
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <strong>{previewJob.subject}</strong>
                <div className="card-meta">
                  To: {previewJob.recipientName} ({previewJob.recipientEmail})
                </div>
              </div>
              <div className="toolbar">
                <button
                  type="button"
                  className={`btn btn-sm${previewMode === "html" ? " btn-primary" : ""}`}
                  onClick={() => setPreviewMode("html")}
                >
                  HTML
                </button>
                <button
                  type="button"
                  className={`btn btn-sm${previewMode === "text" ? " btn-primary" : ""}`}
                  onClick={() => setPreviewMode("text")}
                >
                  Plain Text
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setPreviewJob(null)}
                >
                  Close
                </button>
              </div>
            </div>
            <div className="modal-body">
              {previewMode === "html" ? (
                <iframe
                  title="Simulated email HTML preview"
                  className="preview-frame"
                  sandbox=""
                  srcDoc={previewJob.htmlBody}
                />
              ) : (
                <pre
                  className="mono"
                  style={{
                    whiteSpace: "pre-wrap",
                    margin: 0,
                    background: "var(--surface-muted)",
                    padding: 14,
                    borderRadius: 8,
                    border: "1px solid var(--border)",
                  }}
                >
                  {previewJob.textBody}
                </pre>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
