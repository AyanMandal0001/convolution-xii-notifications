import crypto from "node:crypto";
import type { EmailJob, InAppNotification, Team, User } from "@/db/schema";
import {
  renderNotificationTemplate,
  type EmailProvider,
  type RenderedEmailTemplate,
} from "@/modules/email";
import {
  getDefaultFromAddress,
  getDefaultFromName,
  getDefaultMaxAttempts,
  type EmailJobStatus,
  type NotificationType,
} from "./constants";
import {
  ConflictError,
  NotFoundError,
  RetryLimitExceededError,
} from "./errors";
import type {
  EmailJobWithAttempts,
  NotificationRepository,
} from "./repository";
import type { TriggerNotificationPayload } from "./schemas";

export interface TriggerNotificationResult {
  notification: InAppNotification;
  emailJob: EmailJobWithAttempts;
  domainRecord: {
    kind: "invitation" | "registration" | "none";
    id?: string;
    summary?: string;
  };
}

export interface ProcessQueuedJobsResult {
  processed: number;
  sent: number;
  failed: number;
  skipped: number;
  jobs: EmailJobWithAttempts[];
}

export interface NotificationStats {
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

const DEMO_BASE_URL = "https://convolution-xii.example";

function randomCode(prefix: string, length = 8): string {
  return `${prefix}-${crypto.randomBytes(length).toString("hex").slice(0, length).toUpperCase()}`;
}

export class NotificationService {
  constructor(
    private readonly repository: NotificationRepository,
    private readonly emailProvider: EmailProvider,
  ) {}

  getProviderName(): string {
    return this.emailProvider.name;
  }

  async listUsers(): Promise<User[]> {
    return this.repository.listUsers();
  }

  async listTeams(): Promise<Team[]> {
    return this.repository.listTeams();
  }

  async triggerNotification(
    payload: TriggerNotificationPayload,
  ): Promise<TriggerNotificationResult> {
    const user = await this.repository.findUserById(payload.userId);
    if (!user) {
      throw new NotFoundError(`User ${payload.userId} was not found.`);
    }

    const { rendered, metadata, domainRecord } =
      await this.buildNotificationContent(user, payload);

    const notification = await this.repository.createInAppNotification({
      userId: user.id,
      type: payload.type,
      title: rendered.inAppTitle,
      message: rendered.inAppMessage,
      metadata,
      isRead: false,
      readAt: null,
    });

    const maxAttempts = payload.maxAttempts ?? getDefaultMaxAttempts();
    const createdJob = await this.repository.createEmailJob({
      userId: user.id,
      notificationId: notification.id,
      recipientEmail: user.email,
      recipientName: user.fullName,
      type: payload.type,
      subject: rendered.subject,
      htmlBody: rendered.html,
      textBody: rendered.text,
      templateData: metadata,
      status: "queued",
      attemptCount: 0,
      maxAttempts,
      simulateFailure: payload.simulateFailure ?? false,
      failureReason: payload.failureReason ?? null,
    });

    let finalJob: EmailJobWithAttempts;
    if (payload.processImmediately) {
      finalJob = await this.deliverJob(createdJob, {
        simulateFailure: payload.simulateFailure,
        failureReason: payload.failureReason,
      });
    } else {
      finalJob = { ...createdJob, attempts: [] };
    }

    return {
      notification,
      emailJob: finalJob,
      domainRecord,
    };
  }

  async listNotifications(filters: {
    userId?: string;
    type?: NotificationType;
    unreadOnly?: boolean;
    limit?: number;
  }): Promise<{
    notifications: InAppNotification[];
    unreadCount: number;
  }> {
    const [notifications, unreadList] = await Promise.all([
      this.repository.listInAppNotifications(filters),
      this.repository.listInAppNotifications({
        userId: filters.userId,
        unreadOnly: true,
        limit: 200,
      }),
    ]);

    return {
      notifications,
      unreadCount: unreadList.length,
    };
  }

  async markNotificationRead(
    id: string,
    userId?: string,
  ): Promise<InAppNotification> {
    const existing = await this.repository.findNotificationById(id);
    if (!existing) {
      throw new NotFoundError(`Notification ${id} was not found.`);
    }
    if (userId && existing.userId !== userId) {
      throw new NotFoundError(
        `Notification ${id} was not found for user ${userId}.`,
      );
    }
    if (existing.isRead) {
      return existing;
    }

    const updated = await this.repository.markNotificationRead(id);
    if (!updated) {
      throw new NotFoundError(`Notification ${id} was not found.`);
    }
    return updated;
  }

  async markAllNotificationsRead(userId: string): Promise<{ updatedCount: number }> {
    const user = await this.repository.findUserById(userId);
    if (!user) {
      throw new NotFoundError(`User ${userId} was not found.`);
    }
    const updatedCount = await this.repository.markAllNotificationsRead(userId);
    return { updatedCount };
  }

  async listEmailJobs(filters: {
    status?: EmailJobStatus;
    userId?: string;
    type?: NotificationType;
    limit?: number;
  }): Promise<EmailJobWithAttempts[]> {
    return this.repository.listEmailJobs(filters);
  }

  async processQueuedEmailJobs(
    options: {
      limit?: number;
      simulateFailure?: boolean;
      failureReason?: string;
    } = {},
  ): Promise<ProcessQueuedJobsResult> {
    const queuedJobs = await this.repository.listQueuedEmailJobs(options.limit ?? 25);

    let sent = 0;
    let failed = 0;
    let skipped = 0;
    const processedJobs: EmailJobWithAttempts[] = [];

    for (const job of queuedJobs) {
      if (job.attemptCount >= job.maxAttempts) {
        skipped += 1;
        await this.repository.updateEmailJob(job.id, {
          status: "failed",
          lastError: `Retry limit reached (${job.attemptCount}/${job.maxAttempts} attempts).`,
        });
        const refreshed = await this.repository.findEmailJobById(job.id);
        if (refreshed) processedJobs.push(refreshed);
        continue;
      }

      const updated = await this.deliverJob(job, {
        simulateFailure: options.simulateFailure,
        failureReason: options.failureReason,
      });
      processedJobs.push(updated);
      if (updated.status === "sent") {
        sent += 1;
      } else {
        failed += 1;
      }
    }

    return {
      processed: processedJobs.length,
      sent,
      failed,
      skipped,
      jobs: processedJobs,
    };
  }

  async retryEmailJob(
    jobId: string,
    options: {
      simulateFailure?: boolean;
      failureReason?: string;
    } = {},
  ): Promise<EmailJobWithAttempts> {
    const job = await this.repository.findEmailJobById(jobId);
    if (!job) {
      throw new NotFoundError(`Email job ${jobId} was not found.`);
    }

    if (job.status === "sent") {
      throw new ConflictError(
        "Email job has already been sent and cannot be retried.",
        "ALREADY_SENT",
      );
    }

    if (job.status === "queued") {
      throw new ConflictError(
        "Email job is still queued. Process queued jobs before retrying.",
        "JOB_STILL_QUEUED",
      );
    }

    if (job.attemptCount >= job.maxAttempts) {
      throw new RetryLimitExceededError(job.attemptCount, job.maxAttempts);
    }

    return this.deliverJob(job, {
      simulateFailure: options.simulateFailure,
      failureReason: options.failureReason,
    });
  }

  async getStats(userId?: string): Promise<NotificationStats> {
    const raw = await this.repository.getAggregateStats(userId);
    const attemptedJobs = raw.email.sent + raw.email.failed;
    const deliverySuccessRate =
      attemptedJobs === 0
        ? 0
        : Math.round((raw.email.sent / attemptedJobs) * 1000) / 10;

    return {
      provider: this.emailProvider.name,
      email: {
        ...raw.email,
        deliverySuccessRate,
      },
      inbox: raw.inbox,
      byType: raw.byType,
    };
  }

  private async deliverJob(
    job: EmailJob,
    override: { simulateFailure?: boolean; failureReason?: string },
  ): Promise<EmailJobWithAttempts> {
    const attemptNumber = job.attemptCount + 1;
    const shouldFail =
      override.simulateFailure !== undefined
        ? override.simulateFailure
        : job.simulateFailure;
    const failureReason = override.failureReason ?? job.failureReason ?? undefined;

    const result = await this.emailProvider.send({
      to: { email: job.recipientEmail, name: job.recipientName },
      from: { email: getDefaultFromAddress(), name: getDefaultFromName() },
      subject: job.subject,
      html: job.htmlBody,
      text: job.textBody,
      tags: {
        notificationType: job.type,
        emailJobId: job.id,
        attempt: String(attemptNumber),
      },
      simulation: {
        shouldFail,
        failureReason,
      },
    });

    const attemptedAt = new Date();

    await this.repository.recordDeliveryAttempt({
      emailJobId: job.id,
      attemptNumber,
      provider: result.provider,
      status: result.success ? "sent" : "failed",
      providerMessageId: result.success ? result.messageId : null,
      errorMessage: result.success ? null : result.errorMessage,
      durationMs: result.durationMs,
      attemptedAt,
    });

    if (result.success) {
      await this.repository.updateEmailJob(job.id, {
        status: "sent",
        attemptCount: attemptNumber,
        providerMessageId: result.messageId,
        lastError: null,
        simulateFailure: shouldFail,
        failureReason: failureReason ?? null,
        lastAttemptAt: attemptedAt,
        sentAt: attemptedAt,
      });
    } else {
      await this.repository.updateEmailJob(job.id, {
        status: "failed",
        attemptCount: attemptNumber,
        providerMessageId: null,
        lastError: result.errorMessage,
        simulateFailure: shouldFail,
        failureReason: failureReason ?? null,
        lastAttemptAt: attemptedAt,
      });
    }

    const refreshed = await this.repository.findEmailJobById(job.id);
    if (!refreshed) {
      throw new NotFoundError(`Email job ${job.id} disappeared after update.`);
    }
    return refreshed;
  }

  private async buildNotificationContent(
    user: User,
    payload: TriggerNotificationPayload,
  ): Promise<{
    rendered: RenderedEmailTemplate;
    metadata: Record<string, unknown>;
    domainRecord: TriggerNotificationResult["domainRecord"];
  }> {
    switch (payload.type) {
      case "email_verification": {
        const verificationToken = randomCode("VERIFY", 10);
        const verificationUrl = `${DEMO_BASE_URL}/verify?token=${encodeURIComponent(verificationToken)}`;
        return {
          rendered: renderNotificationTemplate("email_verification", {
            recipientName: user.fullName,
            verificationToken,
            verificationUrl,
            expiresInHours: payload.expiresInHours,
          }),
          metadata: {
            verificationToken,
            verificationUrl,
            expiresInHours: payload.expiresInHours,
          },
          domainRecord: { kind: "none" },
        };
      }

      case "welcome": {
        const dashboardUrl = `${DEMO_BASE_URL}/dashboard`;
        return {
          rendered: renderNotificationTemplate("welcome", {
            recipientName: user.fullName,
            handle: user.handle,
            dashboardUrl,
          }),
          metadata: {
            handle: user.handle,
            dashboardUrl,
          },
          domainRecord: { kind: "none" },
        };
      }

      case "team_invitation": {
        const team =
          (payload.teamId
            ? await this.repository.findTeamById(payload.teamId)
            : null) ?? (await this.repository.findFirstTeam());
        if (!team) {
          throw new NotFoundError("No team found. Seed the database before creating team invitations.");
        }

        const teamName = payload.teamName ?? team.name;
        const eventName = payload.eventName ?? team.eventName;
        const inviterUser = await this.repository.findUserById(team.ownerId);
        const inviterName =
          payload.inviterName ?? inviterUser?.fullName ?? "Convolution XII Organizer (Demo)";
        const token = randomCode("INV", 12);

        const invitation = await this.repository.createInvitation({
          teamId: team.id,
          inviterId: team.ownerId,
          inviteeUserId: user.id,
          inviteeEmail: user.email,
          status: "pending",
          token,
        });

        const acceptUrl = `${DEMO_BASE_URL}/invitations/accept?token=${encodeURIComponent(token)}`;
        return {
          rendered: renderNotificationTemplate("team_invitation", {
            recipientName: user.fullName,
            inviterName,
            teamName,
            teamCode: team.code,
            eventName,
            acceptUrl,
          }),
          metadata: {
            invitationId: invitation.id,
            teamId: team.id,
            teamName,
            teamCode: team.code,
            eventName,
            inviterName,
            token,
          },
          domainRecord: {
            kind: "invitation",
            id: invitation.id,
            summary: `Created pending invitation for ${teamName}`,
          },
        };
      }

      case "team_invitation_accepted": {
        let invitation = payload.invitationId
          ? await this.repository.findInvitationById(payload.invitationId)
          : await this.repository.findLatestPendingInvitationForUser(user.id);

        let team =
          (invitation ? await this.repository.findTeamById(invitation.teamId) : null) ??
          (payload.teamId ? await this.repository.findTeamById(payload.teamId) : null) ??
          (await this.repository.findFirstTeam());

        if (!team) {
          throw new NotFoundError("No team found to associate invitation acceptance.");
        }

        if (invitation) {
          invitation = await this.repository.markInvitationAccepted(invitation.id);
        } else {
          invitation = await this.repository.createInvitation({
            teamId: team.id,
            inviterId: team.ownerId,
            inviteeUserId: user.id,
            inviteeEmail: user.email,
            status: "accepted",
            token: randomCode("INV-ACC", 10),
            respondedAt: new Date(),
          });
        }

        const acceptedByName = payload.acceptedByName ?? user.fullName;
        const teamUrl = `${DEMO_BASE_URL}/teams/${team.code}`;
        return {
          rendered: renderNotificationTemplate("team_invitation_accepted", {
            recipientName: user.fullName,
            acceptedByName,
            teamName: team.name,
            teamCode: team.code,
            eventName: team.eventName,
            teamUrl,
          }),
          metadata: {
            invitationId: invitation?.id,
            teamId: team.id,
            teamName: team.name,
            teamCode: team.code,
            eventName: team.eventName,
            acceptedByName,
          },
          domainRecord: {
            kind: "invitation",
            id: invitation?.id,
            summary: `Invitation marked accepted for ${team.name}`,
          },
        };
      }

      case "registration_confirmation": {
        const team = payload.teamId
          ? await this.repository.findTeamById(payload.teamId)
          : null;
        const registrationCode = randomCode("CXII-REG", 8);

        const registration = await this.repository.createRegistration({
          userId: user.id,
          teamId: team?.id ?? null,
          eventName: payload.eventName,
          status: "confirmed",
          registrationCode,
        });

        const portalUrl = `${DEMO_BASE_URL}/registrations/${registrationCode}`;
        return {
          rendered: renderNotificationTemplate("registration_confirmation", {
            recipientName: user.fullName,
            eventName: payload.eventName,
            teamName: team?.name,
            registrationCode,
            eventDate: payload.eventDate,
            portalUrl,
          }),
          metadata: {
            registrationId: registration.id,
            registrationCode,
            eventName: payload.eventName,
            teamId: team?.id ?? null,
            teamName: team?.name ?? null,
            eventDate: payload.eventDate,
          },
          domainRecord: {
            kind: "registration",
            id: registration.id,
            summary: `Confirmed registration ${registrationCode}`,
          },
        };
      }

      case "deadline_reminder": {
        const submissionUrl = `${DEMO_BASE_URL}/submissions`;
        return {
          rendered: renderNotificationTemplate("deadline_reminder", {
            recipientName: user.fullName,
            eventName: payload.eventName,
            milestone: payload.milestone,
            deadlineAt: payload.deadlineAt,
            hoursRemaining: payload.hoursRemaining,
            submissionUrl,
          }),
          metadata: {
            eventName: payload.eventName,
            milestone: payload.milestone,
            deadlineAt: payload.deadlineAt,
            hoursRemaining: payload.hoursRemaining,
          },
          domainRecord: { kind: "none" },
        };
      }

      case "result_announcement": {
        const team = payload.teamId
          ? await this.repository.findTeamById(payload.teamId)
          : null;
        const resultsUrl = `${DEMO_BASE_URL}/results`;
        return {
          rendered: renderNotificationTemplate("result_announcement", {
            recipientName: user.fullName,
            eventName: payload.eventName,
            teamName: team?.name,
            standing: payload.standing,
            remarks: payload.remarks,
            resultsUrl,
          }),
          metadata: {
            eventName: payload.eventName,
            teamName: team?.name ?? null,
            standing: payload.standing,
            remarks: payload.remarks,
          },
          domainRecord: { kind: "none" },
        };
      }
    }
  }
}
