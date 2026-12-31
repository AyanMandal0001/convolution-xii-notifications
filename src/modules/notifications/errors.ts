export class NotificationModuleError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode: number, code: string) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class NotFoundError extends NotificationModuleError {
  constructor(message: string) {
    super(message, 404, "NOT_FOUND");
  }
}

export class ConflictError extends NotificationModuleError {
  constructor(message: string, code = "CONFLICT") {
    super(message, 409, code);
  }
}

export class RetryLimitExceededError extends ConflictError {
  constructor(attemptCount: number, maxAttempts: number) {
    super(
      `Retry limit reached (${attemptCount}/${maxAttempts} attempts used). Create a new notification to send again.`,
      "RETRY_LIMIT_EXCEEDED",
    );
  }
}
