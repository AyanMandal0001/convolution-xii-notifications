import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SEED_IDS } from "@/db/seed-data";
import { MockEmailProvider } from "@/modules/email";
import {
  createNotificationService,
  triggerNotificationSchema,
  NotFoundError,
  type NotificationService,
} from "@/modules/notifications";
import { createTestDatabase, type TestDbContext } from "./helpers/test-db";

describe("notification flows", () => {
  let ctx: TestDbContext;
  let service: NotificationService;

  beforeEach(async () => {
    ctx = await createTestDatabase({ seed: true });
    service = createNotificationService({
      db: ctx.db,
      emailProvider: new MockEmailProvider(),
    });
  });

  afterEach(async () => {
    await ctx.close();
  });

  it("creates expected in-app notification and queued email job for all 7 flows", async () => {
    const payloads = [
      { type: "email_verification", userId: SEED_IDS.users.meera },
      { type: "welcome", userId: SEED_IDS.users.ananya },
      {
        type: "team_invitation",
        userId: SEED_IDS.users.meera,
        teamId: SEED_IDS.teams.quantumDrift,
      },
      {
        type: "team_invitation_accepted",
        userId: SEED_IDS.users.meera,
        invitationId: SEED_IDS.invitations.meeraToQuantum,
      },
      {
        type: "registration_confirmation",
        userId: SEED_IDS.users.ananya,
        teamId: SEED_IDS.teams.circuitBreakers,
        eventName: "Analog Design Sprint",
      },
      {
        type: "deadline_reminder",
        userId: SEED_IDS.users.rohan,
        eventName: "Analog Design Sprint",
        milestone: "Final Schematic",
        hoursRemaining: 6,
      },
      {
        type: "result_announcement",
        userId: SEED_IDS.users.aarav,
        teamId: SEED_IDS.teams.quantumDrift,
        standing: "Winner — 1st Place",
      },
    ];

    for (const raw of payloads) {
      const parsed = triggerNotificationSchema.parse(raw);
      const result = await service.triggerNotification(parsed);

      expect(result.notification.type).toBe(raw.type);
      expect(result.notification.userId).toBe(raw.userId);
      expect(result.notification.isRead).toBe(false);

      expect(result.emailJob.type).toBe(raw.type);
      expect(result.emailJob.notificationId).toBe(result.notification.id);
      expect(result.emailJob.status).toBe("queued");
      expect(result.emailJob.attemptCount).toBe(0);
      expect(result.emailJob.htmlBody).toContain("<!doctype html>");
      expect(result.emailJob.textBody).toContain("CONVOLUTION XII");
      expect(result.emailJob.attempts).toHaveLength(0);

      if (raw.type === "team_invitation" || raw.type === "team_invitation_accepted") {
        expect(result.domainRecord.kind).toBe("invitation");
        expect(result.domainRecord.id).toBeTruthy();
      }
      if (raw.type === "registration_confirmation") {
        expect(result.domainRecord.kind).toBe("registration");
        expect(result.domainRecord.id).toBeTruthy();
      }
    }
  });

  it("throws NotFoundError when triggering for a non-existent user", async () => {
    const parsed = triggerNotificationSchema.parse({
      type: "welcome",
      userId: "99999999-9999-4999-8999-999999999999",
    });

    await expect(service.triggerNotification(parsed)).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});
