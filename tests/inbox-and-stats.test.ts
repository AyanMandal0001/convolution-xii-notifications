import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SEED_IDS } from "@/db/seed-data";
import { MockEmailProvider } from "@/modules/email";
import {
  createNotificationService,
  triggerNotificationSchema,
  type NotificationService,
} from "@/modules/notifications";
import { createTestDatabase, type TestDbContext } from "./helpers/test-db";

describe("in-app inbox read/unread and statistics", () => {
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

  it("tracks read and unread state and supports marking one and marking all read", async () => {
    // Seeded Aarav has 1 read + 1 unread notification
    const initial = await service.listNotifications({ userId: SEED_IDS.users.aarav });
    expect(initial.notifications).toHaveLength(2);
    expect(initial.unreadCount).toBe(1);

    // Add 2 more unread notifications for Aarav
    const firstNew = await service.triggerNotification(
      triggerNotificationSchema.parse({
        type: "deadline_reminder",
        userId: SEED_IDS.users.aarav,
      }),
    );
    await service.triggerNotification(
      triggerNotificationSchema.parse({
        type: "result_announcement",
        userId: SEED_IDS.users.aarav,
      }),
    );

    const afterTriggers = await service.listNotifications({
      userId: SEED_IDS.users.aarav,
      unreadOnly: true,
    });
    expect(afterTriggers.notifications).toHaveLength(3);
    expect(afterTriggers.unreadCount).toBe(3);

    // Mark one read
    const readOne = await service.markNotificationRead(
      firstNew.notification.id,
      SEED_IDS.users.aarav,
    );
    expect(readOne.isRead).toBe(true);
    expect(readOne.readAt).not.toBeNull();

    const afterOne = await service.listNotifications({ userId: SEED_IDS.users.aarav });
    expect(afterOne.unreadCount).toBe(2);

    // Mark all read
    const bulk = await service.markAllNotificationsRead(SEED_IDS.users.aarav);
    expect(bulk.updatedCount).toBe(2);

    const afterAll = await service.listNotifications({
      userId: SEED_IDS.users.aarav,
      unreadOnly: true,
    });
    expect(afterAll.notifications).toHaveLength(0);
    expect(afterAll.unreadCount).toBe(0);
  });

  it("computes accurate live delivery and inbox statistics", async () => {
    // Seeded state: 4 jobs -> 1 sent, 2 queued, 1 failed (1/2 attempted = 50%)
    const baseStats = await service.getStats(SEED_IDS.users.aarav);
    expect(baseStats.provider).toBe("mock");
    expect(baseStats.email.totalJobs).toBe(4);
    expect(baseStats.email.sent).toBe(1);
    expect(baseStats.email.queued).toBe(2);
    expect(baseStats.email.failed).toBe(1);
    expect(baseStats.email.totalAttempts).toBe(2);
    expect(baseStats.email.failedAttempts).toBe(1);
    expect(baseStats.email.deliverySuccessRate).toBe(50);
    expect(baseStats.inbox.total).toBe(2);
    expect(baseStats.inbox.read).toBe(1);
    expect(baseStats.inbox.unread).toBe(1);

    // Process the 2 queued jobs (both succeed)
    await service.processQueuedEmailJobs();
    const afterProcess = await service.getStats(SEED_IDS.users.aarav);
    expect(afterProcess.email.queued).toBe(0);
    expect(afterProcess.email.sent).toBe(3);
    expect(afterProcess.email.failed).toBe(1);
    expect(afterProcess.email.totalAttempts).toBe(4);
    expect(afterProcess.email.deliverySuccessRate).toBe(75);
  });
});
