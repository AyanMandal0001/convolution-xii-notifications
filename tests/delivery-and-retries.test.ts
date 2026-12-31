import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SEED_IDS } from "@/db/seed-data";
import { MockEmailProvider } from "@/modules/email";
import {
  ConflictError,
  RetryLimitExceededError,
  createNotificationService,
  triggerNotificationSchema,
  type NotificationService,
} from "@/modules/notifications";
import { createTestDatabase, type TestDbContext } from "./helpers/test-db";

describe("email delivery, failures, retries, and limits", () => {
  let ctx: TestDbContext;
  let provider: MockEmailProvider;
  let service: NotificationService;

  beforeEach(async () => {
    ctx = await createTestDatabase({ seed: true });
    provider = new MockEmailProvider();
    service = createNotificationService({
      db: ctx.db,
      emailProvider: provider,
    });
  });

  afterEach(async () => {
    await ctx.close();
  });

  it("processes queued jobs and marks successful and simulated-failure jobs accurately", async () => {
    const okTrigger = await service.triggerNotification(
      triggerNotificationSchema.parse({
        type: "welcome",
        userId: SEED_IDS.users.ananya,
      }),
    );

    const failTrigger = await service.triggerNotification(
      triggerNotificationSchema.parse({
        type: "deadline_reminder",
        userId: SEED_IDS.users.rohan,
        simulateFailure: true,
        failureReason: "Simulated DNS timeout",
      }),
    );

    const batch = await service.processQueuedEmailJobs({ limit: 25 });
    expect(batch.processed).toBeGreaterThanOrEqual(2);

    const jobs = await service.listEmailJobs({});
    const okJob = jobs.find((j) => j.id === okTrigger.emailJob.id);
    const failJob = jobs.find((j) => j.id === failTrigger.emailJob.id);

    expect(okJob?.status).toBe("sent");
    expect(okJob?.attemptCount).toBe(1);
    expect(okJob?.providerMessageId).toMatch(/^mock-/);
    expect(okJob?.attempts).toHaveLength(1);
    expect(okJob?.attempts[0]?.status).toBe("sent");

    expect(failJob?.status).toBe("failed");
    expect(failJob?.attemptCount).toBe(1);
    expect(failJob?.lastError).toBe("Simulated DNS timeout");
    expect(failJob?.attempts).toHaveLength(1);
    expect(failJob?.attempts[0]?.status).toBe("failed");
  });

  it("allows retrying a failed job until it succeeds", async () => {
    const created = await service.triggerNotification(
      triggerNotificationSchema.parse({
        type: "result_announcement",
        userId: SEED_IDS.users.aarav,
        simulateFailure: true,
        failureReason: "Temporary SMTP 421",
        maxAttempts: 3,
        processImmediately: true,
      }),
    );

    expect(created.emailJob.status).toBe("failed");
    expect(created.emailJob.attemptCount).toBe(1);

    const retried = await service.retryEmailJob(created.emailJob.id, {
      simulateFailure: false,
    });

    expect(retried.status).toBe("sent");
    expect(retried.attemptCount).toBe(2);
    expect(retried.lastError).toBeNull();
    expect(retried.providerMessageId).toMatch(/^mock-/);
    expect(retried.attempts).toHaveLength(2);
    expect(retried.attempts[0]?.status).toBe("failed");
    expect(retried.attempts[1]?.status).toBe("sent");

    // Retrying an already sent job should conflict
    await expect(
      service.retryEmailJob(created.emailJob.id),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("enforces retry limits when maxAttempts is exhausted", async () => {
    const created = await service.triggerNotification(
      triggerNotificationSchema.parse({
        type: "email_verification",
        userId: SEED_IDS.users.meera,
        simulateFailure: true,
        failureReason: "Permanent 550 reject",
        maxAttempts: 2,
        processImmediately: true,
      }),
    );

    expect(created.emailJob.attemptCount).toBe(1);
    expect(created.emailJob.maxAttempts).toBe(2);

    // 2nd attempt hits the limit
    const second = await service.retryEmailJob(created.emailJob.id, {
      simulateFailure: true,
    });
    expect(second.status).toBe("failed");
    expect(second.attemptCount).toBe(2);
    expect(second.attempts).toHaveLength(2);

    // 3rd attempt must be blocked
    await expect(
      service.retryEmailJob(created.emailJob.id, { simulateFailure: false }),
    ).rejects.toBeInstanceOf(RetryLimitExceededError);
  });

  it("rejects retrying a job that is still queued", async () => {
    await expect(
      service.retryEmailJob(SEED_IDS.emailJobs.queuedRegistration),
    ).rejects.toBeInstanceOf(ConflictError);
  });
});
