import { describe, expect, it } from "vitest";
import { MockEmailProvider, createEmailProvider } from "@/modules/email";

describe("MockEmailProvider", () => {
  it("simulates successful delivery and records message metadata", async () => {
    const provider = new MockEmailProvider();
    const result = await provider.send({
      to: { email: "test@convolution-xii.example", name: "Test Demo" },
      subject: "Hello Demo",
      html: "<p>Hello</p>",
      text: "Hello",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.provider).toBe("mock");
      expect(result.messageId).toMatch(/^mock-/);
      expect(result.durationMs).toBeGreaterThanOrEqual(5);
    }
    expect(provider.sentMessages).toHaveLength(1);
  });

  it("simulates failures via per-message flag with custom reason", async () => {
    const provider = new MockEmailProvider();
    const result = await provider.send({
      to: { email: "fail@convolution-xii.example" },
      subject: "Failure Test",
      html: "<p>Fail</p>",
      text: "Fail",
      simulation: {
        shouldFail: true,
        failureReason: "Simulated SMTP 550 bounce",
      },
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errorMessage).toBe("Simulated SMTP 550 bounce");
      expect(result.retryable).toBe(true);
    }
    expect(provider.sentMessages).toHaveLength(0);
  });

  it("supports alwaysFail and explicit override to succeed", async () => {
    const provider = new MockEmailProvider({ alwaysFail: true });
    const failed = await provider.send({
      to: { email: "a@convolution-xii.example" },
      subject: "Fail",
      html: "<p>Fail</p>",
      text: "Fail",
    });
    expect(failed.success).toBe(false);

    const overridden = await provider.send({
      to: { email: "a@convolution-xii.example" },
      subject: "Succeed",
      html: "<p>OK</p>",
      text: "OK",
      simulation: { shouldFail: false },
    });
    expect(overridden.success).toBe(true);
  });

  it("supports deterministic failRate injection", async () => {
    const provider = new MockEmailProvider({ failRate: 0.5, random: () => 0.1 });
    const res = await provider.send({
      to: { email: "rate@convolution-xii.example" },
      subject: "Rate test",
      html: "<p>Rate</p>",
      text: "Rate",
    });
    expect(res.success).toBe(false);
  });

  it("rejects unconfigured future providers clearly", () => {
    expect(() => createEmailProvider("resend")).toThrow(/not enabled/i);
    expect(() => createEmailProvider("ses")).toThrow(/not enabled/i);
  });
});
