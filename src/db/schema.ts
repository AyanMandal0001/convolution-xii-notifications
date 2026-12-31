import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", [
  "participant",
  "team_lead",
  "judge",
  "organizer",
]);

export const invitationStatusEnum = pgEnum("invitation_status", [
  "pending",
  "accepted",
  "declined",
]);

export const registrationStatusEnum = pgEnum("registration_status", [
  "pending",
  "confirmed",
  "cancelled",
]);

export const notificationTypeEnum = pgEnum("notification_type", [
  "email_verification",
  "welcome",
  "team_invitation",
  "team_invitation_accepted",
  "registration_confirmation",
  "deadline_reminder",
  "result_announcement",
]);

export const emailJobStatusEnum = pgEnum("email_job_status", [
  "queued",
  "sent",
  "failed",
]);

export const deliveryAttemptStatusEnum = pgEnum("delivery_attempt_status", [
  "sent",
  "failed",
]);

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  fullName: varchar("full_name", { length: 160 }).notNull(),
  handle: varchar("handle", { length: 80 }).notNull().unique(),
  role: userRoleEnum("role").notNull().default("participant"),
  emailVerified: boolean("email_verified").notNull().default(false),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const teams = pgTable(
  "teams",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 120 }).notNull(),
    code: varchar("code", { length: 32 }).notNull().unique(),
    eventName: varchar("event_name", { length: 120 }).notNull(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("teams_owner_id_idx").on(table.ownerId)],
);

export const invitations = pgTable(
  "invitations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    teamId: uuid("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    inviterId: uuid("inviter_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    inviteeUserId: uuid("invitee_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    inviteeEmail: varchar("invitee_email", { length: 255 }).notNull(),
    status: invitationStatusEnum("status").notNull().default("pending"),
    token: varchar("token", { length: 120 }).notNull().unique(),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("invitations_team_id_idx").on(table.teamId),
    index("invitations_invitee_user_id_idx").on(table.inviteeUserId),
  ],
);

export const registrations = pgTable(
  "registrations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    teamId: uuid("team_id").references(() => teams.id, { onDelete: "set null" }),
    eventName: varchar("event_name", { length: 120 }).notNull(),
    status: registrationStatusEnum("status").notNull().default("confirmed"),
    registrationCode: varchar("registration_code", { length: 48 }).notNull().unique(),
    registeredAt: timestamp("registered_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("registrations_user_id_idx").on(table.userId),
    index("registrations_team_id_idx").on(table.teamId),
  ],
);

export const inAppNotifications = pgTable(
  "in_app_notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: notificationTypeEnum("type").notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    message: text("message").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    isRead: boolean("is_read").notNull().default(false),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("in_app_notifications_user_id_idx").on(table.userId),
    index("in_app_notifications_is_read_idx").on(table.userId, table.isRead),
  ],
);

export const emailJobs = pgTable(
  "email_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    notificationId: uuid("notification_id").references(() => inAppNotifications.id, {
      onDelete: "set null",
    }),
    recipientEmail: varchar("recipient_email", { length: 255 }).notNull(),
    recipientName: varchar("recipient_name", { length: 160 }).notNull(),
    type: notificationTypeEnum("type").notNull(),
    subject: varchar("subject", { length: 240 }).notNull(),
    htmlBody: text("html_body").notNull(),
    textBody: text("text_body").notNull(),
    templateData: jsonb("template_data")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    status: emailJobStatusEnum("status").notNull().default("queued"),
    attemptCount: integer("attempt_count").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(3),
    lastError: text("last_error"),
    simulateFailure: boolean("simulate_failure").notNull().default(false),
    failureReason: text("failure_reason"),
    providerMessageId: varchar("provider_message_id", { length: 160 }),
    lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("email_jobs_status_idx").on(table.status),
    index("email_jobs_user_id_idx").on(table.userId),
    index("email_jobs_notification_id_idx").on(table.notificationId),
  ],
);

export const emailDeliveryAttempts = pgTable(
  "email_delivery_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    emailJobId: uuid("email_job_id")
      .notNull()
      .references(() => emailJobs.id, { onDelete: "cascade" }),
    attemptNumber: integer("attempt_number").notNull(),
    provider: varchar("provider", { length: 64 }).notNull(),
    status: deliveryAttemptStatusEnum("status").notNull(),
    providerMessageId: varchar("provider_message_id", { length: 160 }),
    errorMessage: text("error_message"),
    durationMs: integer("duration_ms").notNull().default(0),
    attemptedAt: timestamp("attempted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("email_delivery_attempts_job_id_idx").on(table.emailJobId)],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Team = typeof teams.$inferSelect;
export type Invitation = typeof invitations.$inferSelect;
export type Registration = typeof registrations.$inferSelect;
export type InAppNotification = typeof inAppNotifications.$inferSelect;
export type EmailJob = typeof emailJobs.$inferSelect;
export type EmailDeliveryAttempt = typeof emailDeliveryAttempts.$inferSelect;

export type NotificationType = (typeof notificationTypeEnum.enumValues)[number];
export type EmailJobStatus = (typeof emailJobStatusEnum.enumValues)[number];
export type InvitationStatus = (typeof invitationStatusEnum.enumValues)[number];
export type RegistrationStatus = (typeof registrationStatusEnum.enumValues)[number];
