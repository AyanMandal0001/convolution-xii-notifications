import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import {
  emailDeliveryAttempts,
  emailJobs,
  inAppNotifications,
  invitations,
  registrations,
  teams,
  users,
  type EmailDeliveryAttempt,
  type EmailJob,
  type EmailJobStatus,
  type InAppNotification,
  type Invitation,
  type NotificationType,
  type Registration,
  type Team,
  type User,
} from "@/db/schema";

export interface EmailJobWithAttempts extends EmailJob {
  attempts: EmailDeliveryAttempt[];
}

export class NotificationRepository {
  constructor(private readonly db: AppDatabase) {}

  async listUsers(): Promise<User[]> {
    return this.db.select().from(users).orderBy(asc(users.fullName));
  }

  async findUserById(id: string): Promise<User | null> {
    const [row] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return row ?? null;
  }

  async listTeams(): Promise<Team[]> {
    return this.db.select().from(teams).orderBy(asc(teams.name));
  }

  async findTeamById(id: string): Promise<Team | null> {
    const [row] = await this.db.select().from(teams).where(eq(teams.id, id)).limit(1);
    return row ?? null;
  }

  async findFirstTeam(): Promise<Team | null> {
    const [row] = await this.db.select().from(teams).orderBy(asc(teams.createdAt)).limit(1);
    return row ?? null;
  }

  async findInvitationById(id: string): Promise<Invitation | null> {
    const [row] = await this.db
      .select()
      .from(invitations)
      .where(eq(invitations.id, id))
      .limit(1);
    return row ?? null;
  }

  async findLatestPendingInvitationForUser(userId: string): Promise<Invitation | null> {
    const [row] = await this.db
      .select()
      .from(invitations)
      .where(and(eq(invitations.inviteeUserId, userId), eq(invitations.status, "pending")))
      .orderBy(desc(invitations.createdAt))
      .limit(1);
    return row ?? null;
  }

  async createInvitation(values: typeof invitations.$inferInsert): Promise<Invitation> {
    const [row] = await this.db.insert(invitations).values(values).returning();
    return row;
  }

  async markInvitationAccepted(id: string): Promise<Invitation | null> {
    const [row] = await this.db
      .update(invitations)
      .set({ status: "accepted", respondedAt: new Date() })
      .where(eq(invitations.id, id))
      .returning();
    return row ?? null;
  }

  async createRegistration(
    values: typeof registrations.$inferInsert,
  ): Promise<Registration> {
    const [row] = await this.db.insert(registrations).values(values).returning();
    return row;
  }

  async createInAppNotification(
    values: typeof inAppNotifications.$inferInsert,
  ): Promise<InAppNotification> {
    const [row] = await this.db.insert(inAppNotifications).values(values).returning();
    return row;
  }

  async listInAppNotifications(filters: {
    userId?: string;
    type?: NotificationType;
    unreadOnly?: boolean;
    limit?: number;
  }): Promise<InAppNotification[]> {
    const conditions = [];
    if (filters.userId) {
      conditions.push(eq(inAppNotifications.userId, filters.userId));
    }
    if (filters.type) {
      conditions.push(eq(inAppNotifications.type, filters.type));
    }
    if (filters.unreadOnly) {
      conditions.push(eq(inAppNotifications.isRead, false));
    }

    const query = this.db
      .select()
      .from(inAppNotifications)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(inAppNotifications.createdAt))
      .limit(filters.limit ?? 50);

    return query;
  }

  async findNotificationById(id: string): Promise<InAppNotification | null> {
    const [row] = await this.db
      .select()
      .from(inAppNotifications)
      .where(eq(inAppNotifications.id, id))
      .limit(1);
    return row ?? null;
  }

  async markNotificationRead(id: string): Promise<InAppNotification | null> {
    const [row] = await this.db
      .update(inAppNotifications)
      .set({ isRead: true, readAt: new Date() })
      .where(eq(inAppNotifications.id, id))
      .returning();
    return row ?? null;
  }

  async markAllNotificationsRead(userId: string): Promise<number> {
    const updated = await this.db
      .update(inAppNotifications)
      .set({ isRead: true, readAt: new Date() })
      .where(
        and(eq(inAppNotifications.userId, userId), eq(inAppNotifications.isRead, false)),
      )
      .returning({ id: inAppNotifications.id });
    return updated.length;
  }

  async createEmailJob(values: typeof emailJobs.$inferInsert): Promise<EmailJob> {
    const [row] = await this.db.insert(emailJobs).values(values).returning();
    return row;
  }

  async findEmailJobById(id: string): Promise<EmailJobWithAttempts | null> {
    const [job] = await this.db
      .select()
      .from(emailJobs)
      .where(eq(emailJobs.id, id))
      .limit(1);

    if (!job) {
      return null;
    }

    const attempts = await this.db
      .select()
      .from(emailDeliveryAttempts)
      .where(eq(emailDeliveryAttempts.emailJobId, job.id))
      .orderBy(asc(emailDeliveryAttempts.attemptNumber));

    return { ...job, attempts };
  }

  async listQueuedEmailJobs(limit: number): Promise<EmailJob[]> {
    return this.db
      .select()
      .from(emailJobs)
      .where(eq(emailJobs.status, "queued"))
      .orderBy(asc(emailJobs.createdAt))
      .limit(limit);
  }

  async listEmailJobs(filters: {
    status?: EmailJobStatus;
    userId?: string;
    type?: NotificationType;
    limit?: number;
  }): Promise<EmailJobWithAttempts[]> {
    const conditions = [];
    if (filters.status) {
      conditions.push(eq(emailJobs.status, filters.status));
    }
    if (filters.userId) {
      conditions.push(eq(emailJobs.userId, filters.userId));
    }
    if (filters.type) {
      conditions.push(eq(emailJobs.type, filters.type));
    }

    const jobs = await this.db
      .select()
      .from(emailJobs)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(emailJobs.createdAt))
      .limit(filters.limit ?? 50);

    if (jobs.length === 0) {
      return [];
    }

    const jobIds = jobs.map((j) => j.id);
    const attempts = await this.db
      .select()
      .from(emailDeliveryAttempts)
      .where(inArray(emailDeliveryAttempts.emailJobId, jobIds))
      .orderBy(asc(emailDeliveryAttempts.attemptNumber));

    const attemptsByJob = new Map<string, EmailDeliveryAttempt[]>();
    for (const attempt of attempts) {
      const existing = attemptsByJob.get(attempt.emailJobId) ?? [];
      existing.push(attempt);
      attemptsByJob.set(attempt.emailJobId, existing);
    }

    return jobs.map((job) => ({
      ...job,
      attempts: attemptsByJob.get(job.id) ?? [],
    }));
  }

  async recordDeliveryAttempt(
    values: typeof emailDeliveryAttempts.$inferInsert,
  ): Promise<EmailDeliveryAttempt> {
    const [row] = await this.db
      .insert(emailDeliveryAttempts)
      .values(values)
      .returning();
    return row;
  }

  async updateEmailJob(
    id: string,
    values: Partial<typeof emailJobs.$inferInsert>,
  ): Promise<EmailJob> {
    const [row] = await this.db
      .update(emailJobs)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(emailJobs.id, id))
      .returning();
    return row;
  }

  async getAggregateStats(userId?: string): Promise<{
    email: {
      totalJobs: number;
      queued: number;
      sent: number;
      failed: number;
      exhaustedRetries: number;
      totalAttempts: number;
      failedAttempts: number;
    };
    inbox: {
      total: number;
      read: number;
      unread: number;
    };
    byType: Array<{ type: NotificationType; count: number }>;
  }> {
    const [emailCounts] = await this.db
      .select({
        totalJobs: sql<number>`count(*)::int`,
        queued: sql<number>`count(*) filter (where ${emailJobs.status} = 'queued')::int`,
        sent: sql<number>`count(*) filter (where ${emailJobs.status} = 'sent')::int`,
        failed: sql<number>`count(*) filter (where ${emailJobs.status} = 'failed')::int`,
        exhaustedRetries: sql<number>`count(*) filter (where ${emailJobs.status} = 'failed' and ${emailJobs.attemptCount} >= ${emailJobs.maxAttempts})::int`,
      })
      .from(emailJobs);

    const [attemptCounts] = await this.db
      .select({
        totalAttempts: sql<number>`count(*)::int`,
        failedAttempts: sql<number>`count(*) filter (where ${emailDeliveryAttempts.status} = 'failed')::int`,
      })
      .from(emailDeliveryAttempts);

    const [inboxCounts] = await this.db
      .select({
        total: sql<number>`count(*)::int`,
        read: sql<number>`count(*) filter (where ${inAppNotifications.isRead} = true)::int`,
        unread: sql<number>`count(*) filter (where ${inAppNotifications.isRead} = false)::int`,
      })
      .from(inAppNotifications)
      .where(userId ? eq(inAppNotifications.userId, userId) : undefined);

    const byTypeRows = await this.db
      .select({
        type: emailJobs.type,
        count: sql<number>`count(*)::int`,
      })
      .from(emailJobs)
      .groupBy(emailJobs.type)
      .orderBy(desc(sql`count(*)`));

    return {
      email: {
        totalJobs: emailCounts?.totalJobs ?? 0,
        queued: emailCounts?.queued ?? 0,
        sent: emailCounts?.sent ?? 0,
        failed: emailCounts?.failed ?? 0,
        exhaustedRetries: emailCounts?.exhaustedRetries ?? 0,
        totalAttempts: attemptCounts?.totalAttempts ?? 0,
        failedAttempts: attemptCounts?.failedAttempts ?? 0,
      },
      inbox: {
        total: inboxCounts?.total ?? 0,
        read: inboxCounts?.read ?? 0,
        unread: inboxCounts?.unread ?? 0,
      },
      byType: byTypeRows.map((row) => ({
        type: row.type,
        count: row.count,
      })),
    };
  }
}
