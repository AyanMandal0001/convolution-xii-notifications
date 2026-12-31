"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  NOTIFICATION_LABELS,
  NOTIFICATION_TYPES,
  type NotificationType,
} from "@/modules/notifications/constants";
import type { InAppNotificationDto, UserDto } from "@/lib/types";

function formatTimestamp(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString();
}

export function InboxClient() {
  const [users, setUsers] = useState<UserDto[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<"all" | NotificationType>("all");
  const [unreadOnly, setUnreadOnly] = useState<boolean>(false);

  const [notifications, setNotifications] = useState<InAppNotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const loadInbox = useCallback(
    async (userId: string, nextType: "all" | NotificationType, onlyUnread: boolean) => {
      const params = new URLSearchParams({ limit: "100" });
      if (userId) params.set("userId", userId);
      if (nextType !== "all") params.set("type", nextType);
      if (onlyUnread) params.set("unreadOnly", "true");

      const res = await fetch(`/api/notifications?${params.toString()}`, {
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(body?.error?.message ?? "Failed to load inbox notifications.");
      }
      setNotifications(body.notifications);
      setUnreadCount(body.unreadCount);
    },
    [],
  );

  useEffect(() => {
    let active = true;
    async function init() {
      setLoading(true);
      setErrorMessage(null);
      try {
        const res = await fetch("/api/users", { cache: "no-store" });
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(body?.error?.message ?? "Failed to load synthetic users.");
        }
        if (!active) return;
        const userList: UserDto[] = body.users ?? [];
        setUsers(userList);
        const firstUserId = userList[0]?.id ?? "";
        setSelectedUserId(firstUserId);
        await loadInbox(firstUserId, "all", false);
      } catch (err) {
        if (!active) return;
        setErrorMessage(err instanceof Error ? err.message : "Unable to load inbox.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [loadInbox]);

  async function refresh(
    userId = selectedUserId,
    nextType = typeFilter,
    onlyUnread = unreadOnly,
  ) {
    setErrorMessage(null);
    try {
      await loadInbox(userId, nextType, onlyUnread);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to refresh inbox.");
    }
  }

  async function handleMarkRead(id: string) {
    setBusyId(id);
    setErrorMessage(null);
    setBannerMessage(null);
    try {
      const res = await fetch(`/api/notifications/${id}/read`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: selectedUserId || undefined }),
      });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body?.error?.message ?? "Failed to mark notification read.");
      }
      await refresh();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to mark read.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkAllRead() {
    if (!selectedUserId) return;
    setBusyId("all");
    setErrorMessage(null);
    setBannerMessage(null);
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
      await refresh();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to mark all read.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            In-App Inbox <span className="badge badge-info">{unreadCount} unread</span>
          </h1>
          <p className="page-subtitle">
            Browse and acknowledge synthetic notifications per dummy participant.
          </p>
        </div>
        <div className="toolbar">
          <Link href="/dashboard" className="btn">
            Back to Dashboard
          </Link>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!selectedUserId || unreadCount === 0 || busyId !== null}
            onClick={() => void handleMarkAllRead()}
          >
            Mark all read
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

      <section className="card">
        <div className="form-row" style={{ marginBottom: 0 }}>
          <label className="field">
            <span>Dummy user</span>
            <select
              value={selectedUserId}
              onChange={(e) => {
                const next = e.target.value;
                setSelectedUserId(next);
                void refresh(next, typeFilter, unreadOnly);
              }}
            >
              {users.length === 0 ? (
                <option value="">No users loaded</option>
              ) : (
                users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.fullName} — {user.email}
                  </option>
                ))
              )}
            </select>
          </label>

          <label className="field">
            <span>Notification type</span>
            <select
              value={typeFilter}
              onChange={(e) => {
                const next = e.target.value as "all" | NotificationType;
                setTypeFilter(next);
                void refresh(selectedUserId, next, unreadOnly);
              }}
            >
              <option value="all">All types</option>
              {NOTIFICATION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {NOTIFICATION_LABELS[type]}
                </option>
              ))}
            </select>
          </label>

          <label className="field-inline" style={{ marginTop: 18 }}>
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => {
                const next = e.target.checked;
                setUnreadOnly(next);
                void refresh(selectedUserId, typeFilter, next);
              }}
            />
            <span>Unread only</span>
          </label>

          <button
            type="button"
            className="btn"
            style={{ marginTop: 18 }}
            onClick={() => void refresh()}
          >
            Refresh
          </button>
        </div>
      </section>

      <section className="card">
        {loading ? (
          <div className="empty-state">Loading inbox...</div>
        ) : notifications.length === 0 ? (
          <div className="empty-state">
            No notifications match your current filters.
          </div>
        ) : (
          <div className="notification-list">
            {notifications.map((item) => (
              <article
                key={item.id}
                className={`notification-item${item.isRead ? "" : " unread"}`}
              >
                <div style={{ flex: 1 }}>
                  <h2 className="notification-title">{item.title}</h2>
                  <p className="notification-message">{item.message}</p>
                  <div className="notification-meta">
                    <span className="badge badge-neutral">
                      {NOTIFICATION_LABELS[item.type]}
                    </span>
                    <span
                      className={item.isRead ? "badge badge-neutral" : "badge badge-info"}
                    >
                      {item.isRead ? "Read" : "Unread"}
                    </span>
                    <span>Created: {formatTimestamp(item.createdAt)}</span>
                    {item.readAt ? (
                      <span>Read at: {formatTimestamp(item.readAt)}</span>
                    ) : null}
                  </div>
                </div>
                {!item.isRead ? (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={busyId !== null}
                    onClick={() => void handleMarkRead(item.id)}
                  >
                    {busyId === item.id ? "Updating..." : "Mark read"}
                  </button>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
