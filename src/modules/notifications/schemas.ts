import { z } from "zod";
import { EMAIL_JOB_STATUSES, NOTIFICATION_TYPES } from "./constants";

export const uuidSchema = z.string().uuid("Must be a valid UUID");

export const notificationTypeSchema = z.enum(NOTIFICATION_TYPES);
export const emailJobStatusSchema = z.enum(EMAIL_JOB_STATUSES);

const baseTriggerFields = {
  userId: uuidSchema,
  simulateFailure: z.boolean().optional().default(false),
  failureReason: z.string().trim().min(1).max(300).optional(),
  maxAttempts: z.number().int().min(1).max(10).optional(),
  processImmediately: z.boolean().optional().default(false),
};

export const triggerNotificationSchema = z.discriminatedUnion("type", [
  z.object({
    ...baseTriggerFields,
    type: z.literal("email_verification"),
    expiresInHours: z.number().int().min(1).max(168).optional().default(24),
  }),
  z.object({
    ...baseTriggerFields,
    type: z.literal("welcome"),
  }),
  z.object({
    ...baseTriggerFields,
    type: z.literal("team_invitation"),
    teamId: uuidSchema.optional(),
    teamName: z.string().trim().min(2).max(120).optional(),
    eventName: z.string().trim().min(2).max(120).optional(),
    inviterName: z.string().trim().min(2).max(120).optional(),
  }),
  z.object({
    ...baseTriggerFields,
    type: z.literal("team_invitation_accepted"),
    invitationId: uuidSchema.optional(),
    teamId: uuidSchema.optional(),
    acceptedByName: z.string().trim().min(2).max(120).optional(),
  }),
  z.object({
    ...baseTriggerFields,
    type: z.literal("registration_confirmation"),
    teamId: uuidSchema.optional(),
    eventName: z.string().trim().min(2).max(120).optional().default("Algorithmic Showdown"),
    eventDate: z
      .string()
      .trim()
      .min(2)
      .max(120)
      .optional()
      .default("January 18, 2027 · 10:00 IST (Demo)"),
  }),
  z.object({
    ...baseTriggerFields,
    type: z.literal("deadline_reminder"),
    eventName: z.string().trim().min(2).max(120).optional().default("Analog Design Sprint"),
    milestone: z.string().trim().min(2).max(160).optional().default("Final Schematic Submission"),
    deadlineAt: z.string().trim().min(2).max(120).optional().default("2026-12-30 18:00 IST"),
    hoursRemaining: z.number().int().min(1).max(720).optional().default(24),
  }),
  z.object({
    ...baseTriggerFields,
    type: z.literal("result_announcement"),
    teamId: uuidSchema.optional(),
    eventName: z.string().trim().min(2).max(120).optional().default("Algorithmic Showdown"),
    standing: z.string().trim().min(2).max(120).optional().default("Finalist — Top 8"),
    remarks: z
      .string()
      .trim()
      .min(2)
      .max(500)
      .optional()
      .default("Strong algorithmic efficiency and clear documentation in the demo round."),
  }),
]);

export type TriggerNotificationInput = z.input<typeof triggerNotificationSchema>;
export type TriggerNotificationPayload = z.output<typeof triggerNotificationSchema>;

export const listNotificationsQuerySchema = z.object({
  userId: uuidSchema.optional(),
  type: notificationTypeSchema.optional(),
  unreadOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
});

export const markReadBodySchema = z
  .object({
    userId: uuidSchema.optional(),
  })
  .optional()
  .default({});

export const markAllReadSchema = z.object({
  userId: uuidSchema,
});

export const listEmailJobsQuerySchema = z.object({
  status: emailJobStatusSchema.optional(),
  userId: uuidSchema.optional(),
  type: notificationTypeSchema.optional(),
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
});

export const processEmailJobsSchema = z
  .object({
    limit: z.number().int().min(1).max(100).optional().default(25),
    simulateFailure: z.boolean().optional(),
    failureReason: z.string().trim().min(1).max(300).optional(),
  })
  .optional()
  .default({ limit: 25 });

export const retryEmailJobSchema = z
  .object({
    simulateFailure: z.boolean().optional(),
    failureReason: z.string().trim().min(1).max(300).optional(),
  })
  .optional()
  .default({});

export const statsQuerySchema = z.object({
  userId: uuidSchema.optional(),
});
