import crypto from "node:crypto";
import type { EmailMessage, EmailProvider, EmailSendResult } from "./types";

export interface MockEmailProviderOptions {
  /**
   * Force every delivery attempt to fail unless overridden per-message.
   */
  alwaysFail?: boolean;
  /**
   * Default simulated failure probability (0 to 1). Defaults to 0.
   */
  failRate?: number;
  /**
   * Default error message used for simulated failures.
   */
  defaultFailureReason?: string;
  /**
   * Optional injected random generator for deterministic tests.
   */
  random?: () => number;
}

export class MockEmailProvider implements EmailProvider {
  public readonly name = "mock";
  public readonly sentMessages: Array<{
    messageId: string;
    to: string;
    subject: string;
    sentAt: Date;
  }> = [];

  private readonly alwaysFail: boolean;
  private readonly failRate: number;
  private readonly defaultFailureReason: string;
  private readonly random: () => number;

  constructor(options: MockEmailProviderOptions = {}) {
    this.alwaysFail = options.alwaysFail ?? false;
    this.failRate = Math.min(1, Math.max(0, options.failRate ?? 0));
    this.defaultFailureReason =
      options.defaultFailureReason ??
      "Simulated delivery failure: recipient SMTP server returned 450 Mailbox busy";
    this.random = options.random ?? Math.random;
  }

  async send(message: EmailMessage): Promise<EmailSendResult> {
    const start = Date.now();

    if (!message.to.email || !message.to.email.includes("@")) {
      return {
        success: false,
        provider: this.name,
        errorMessage: "Invalid recipient email address",
        durationMs: Math.max(1, Date.now() - start),
        retryable: false,
      };
    }

    const explicitFail = message.simulation?.shouldFail;
    const shouldFail =
      explicitFail === true
        ? true
        : explicitFail === false
          ? false
          : this.alwaysFail || (this.failRate > 0 && this.random() < this.failRate);

    if (shouldFail) {
      return {
        success: false,
        provider: this.name,
        errorMessage:
          message.simulation?.failureReason?.trim() || this.defaultFailureReason,
        durationMs: Math.max(5, Date.now() - start),
        retryable: true,
      };
    }

    const messageId = `mock-${crypto.randomUUID()}`;
    this.sentMessages.push({
      messageId,
      to: message.to.email,
      subject: message.subject,
      sentAt: new Date(),
    });

    return {
      success: true,
      provider: this.name,
      messageId,
      durationMs: Math.max(5, Date.now() - start),
    };
  }
}
