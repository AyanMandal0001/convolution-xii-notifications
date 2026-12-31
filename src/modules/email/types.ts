export interface EmailRecipient {
  email: string;
  name?: string;
}

export interface EmailMessage {
  to: EmailRecipient;
  from?: EmailRecipient;
  subject: string;
  html: string;
  text: string;
  tags?: Record<string, string>;
  /**
   * Mock-only hint allowing tests and the local dashboard to deterministically
   * simulate delivery failures without sending real email.
   */
  simulation?: {
    shouldFail?: boolean;
    failureReason?: string;
  };
}

export interface EmailSendSuccess {
  success: true;
  provider: string;
  messageId: string;
  durationMs: number;
}

export interface EmailSendFailure {
  success: false;
  provider: string;
  errorMessage: string;
  durationMs: number;
  retryable: boolean;
}

export type EmailSendResult = EmailSendSuccess | EmailSendFailure;

/**
 * Provider-agnostic interface implemented by MockEmailProvider today.
 * Future adapters (e.g., ResendEmailProvider or SesEmailProvider) should
 * implement this contract so NotificationService stays unchanged.
 */
export interface EmailProvider {
  readonly name: string;
  send(message: EmailMessage): Promise<EmailSendResult>;
}
