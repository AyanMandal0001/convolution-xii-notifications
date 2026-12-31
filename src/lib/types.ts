import type { NotificationType, EmailJobStatus } from "@/modules/notifications/constants";

export interface UserDto {
  id: string;
  email: string;
  fullName: string;
  handle: string;
  role: string;
  emailVerified: boolean;
  createdAt: string;
}

export interface TeamDto {
  id: string;
  name: string;
  code: string;
  eventName: string;
  ownerId: string;
}

export interface InAppNotificationDto {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  metadata: Record<string, unknown>;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface EmailAttemptDto {
  id: string;
  emailJobId: string;
  attemptNumber: number;
  provider: string;
  status: "sent" | "failed";
  providerMessageId: string | null;
  errorMessage: string | null;
  durationMs: number;
  attemptedAt: string;
}

export interface EmailJobDto {
  id: string;
  userId: string;
  notificationId: string | null;
  recipientEmail: string;
  recipientName: string;
  type: NotificationType;
  subject: string;
  htmlBody: string;
  textBody: string;
  status: EmailJobStatus;
  attemptCount: number;
  maxAttempts: number;
  lastError: string | null;
  simulateFailure: boolean;
  failureReason: string | null;
  providerMessageId: string | null;
  lastAttemptAt: string | null;
  sentAt: string | null;
  createdAt: string;
  updatedAt: string;
  attempts: EmailAttemptDto[];
}

export interface StatsDto {
  provider: string;
  email: {
    totalJobs: number;
    queued: number;
    sent: number;
    failed: number;
    exhaustedRetries: number;
    totalAttempts: number;
    failedAttempts: number;
    deliverySuccessRate: number;
  };
  inbox: {
    total: number;
    read: number;
    unread: number;
  };
  byType: Array<{ type: NotificationType; count: number }>;
}
