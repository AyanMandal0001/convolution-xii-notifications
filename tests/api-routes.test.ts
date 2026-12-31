import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SEED_IDS } from "@/db/seed-data";
import { MockEmailProvider } from "@/modules/email";
import type { NotificationService } from "@/modules/notifications";
import { createTestDatabase, type TestDbContext } from "./helpers/test-db";

let activeService: NotificationService;

vi.mock("@/modules/notifications", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/modules/notifications")>();
  return {
    ...actual,
    getNotificationService: () => activeService,
  };
});

import { POST as triggerPOST } from "@/app/api/notifications/trigger/route";
import { GET as notificationsGET } from "@/app/api/notifications/route";
import { PATCH as markReadPATCH } from "@/app/api/notifications/[id]/read/route";
import { PATCH as markAllReadPATCH } from "@/app/api/notifications/read-all/route";
import { GET as emailJobsGET } from "@/app/api/email-jobs/route";
import { POST as processJobsPOST } from "@/app/api/email-jobs/process/route";
import { POST as retryJobPOST } from "@/app/api/email-jobs/[id]/retry/route";
import { GET as statsGET } from "@/app/api/stats/route";
import { createNotificationService } from "@/modules/notifications";

describe("API route handlers and Zod validation", () => {
  let ctx: TestDbContext;

  beforeEach(async () => {
    ctx = await createTestDatabase({ seed: true });
    activeService = createNotificationService({
      db: ctx.db,
      emailProvider: new MockEmailProvider(),
    });
  });

  afterEach(async () => {
    await ctx.close();
  });

  it("rejects invalid trigger payloads with structured 400 validation errors", async () => {
    const req = new Request("http://localhost/api/notifications/trigger", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "unknown_type",
        userId: "not-a-uuid",
      }),
    });

    const res = await triggerPOST(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(Array.isArray(body.error.details)).toBe(true);
    expect(body.error.details.length).toBeGreaterThan(0);
  });

  it("rejects malformed JSON cleanly", async () => {
    const req = new Request("http://localhost/api/notifications/trigger", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad json",
    });

    const res = await triggerPOST(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe("INVALID_JSON");
  });

  it("rejects invalid UUID query params and path params", async () => {
    const notifRes = await notificationsGET(
      new Request("http://localhost/api/notifications?userId=bad-id"),
    );
    expect(notifRes.status).toBe(400);

    const readRes = await markReadPATCH(
      new Request("http://localhost/api/notifications/bad-id/read", {
        method: "PATCH",
      }),
      { params: Promise.resolve({ id: "bad-id" }) },
    );
    expect(readRes.status).toBe(400);

    const retryRes = await retryJobPOST(
      new Request("http://localhost/api/email-jobs/bad-id/retry", {
        method: "POST",
      }),
      { params: Promise.resolve({ id: "bad-id" }) },
    );
    expect(retryRes.status).toBe(400);
  });

  it("executes full HTTP lifecycle: trigger, list, mark read, process, retry, stats", async () => {
    // 1. Trigger a simulated-failure job
    const triggerRes = await triggerPOST(
      new Request("http://localhost/api/notifications/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "welcome",
          userId: SEED_IDS.users.ananya,
          simulateFailure: true,
          failureReason: "Simulated 503 outage",
          maxAttempts: 2,
        }),
      }),
    );
    expect(triggerRes.status).toBe(201);
    const triggered = await triggerRes.json();
    const jobId: string = triggered.emailJob.id;
    const notifId: string = triggered.notification.id;

    // 2. Process queued jobs
    const processRes = await processJobsPOST(
      new Request("http://localhost/api/email-jobs/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 10 }),
      }),
    );
    expect(processRes.status).toBe(200);
    const processed = await processRes.json();
    expect(processed.failed).toBe(1);

    // 3. Verify failed job appears in filtered listing
    const jobsRes = await emailJobsGET(
      new Request("http://localhost/api/email-jobs?status=failed"),
    );
    expect(jobsRes.status).toBe(200);
    const jobsBody = await jobsRes.json();
    expect(jobsBody.jobs.some((j: { id: string }) => j.id === jobId)).toBe(true);

    // 4. Retry with simulateFailure: false -> succeeds
    const retryRes = await retryJobPOST(
      new Request(`http://localhost/api/email-jobs/${jobId}/retry`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ simulateFailure: false }),
      }),
      { params: Promise.resolve({ id: jobId }) },
    );
    expect(retryRes.status).toBe(200);
    const retryBody = await retryRes.json();
    expect(retryBody.job.status).toBe("sent");
    expect(retryBody.job.attemptCount).toBe(2);

    // 5. Mark single notification read and mark-all read
    const readRes = await markReadPATCH(
      new Request(`http://localhost/api/notifications/${notifId}/read`, {
        method: "PATCH",
      }),
      { params: Promise.resolve({ id: notifId }) },
    );
    expect(readRes.status).toBe(200);
    expect((await readRes.json()).notification.isRead).toBe(true);

    const readAllRes = await markAllReadPATCH(
      new Request("http://localhost/api/notifications/read-all", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: SEED_IDS.users.aarav }),
      }),
    );
    expect(readAllRes.status).toBe(200);
    expect((await readAllRes.json()).updatedCount).toBe(1);

    // 6. Stats endpoint returns valid summary
    const statsRes = await statsGET(
      new Request(`http://localhost/api/stats?userId=${SEED_IDS.users.aarav}`),
    );
    expect(statsRes.status).toBe(200);
    const stats = await statsRes.json();
    expect(stats.provider).toBe("mock");
    expect(stats.email.totalJobs).toBe(5);
    expect(stats.inbox.unread).toBe(0);
  });
});
