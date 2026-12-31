import { getDb, type AppDatabase } from "@/db";
import { createEmailProvider, type EmailProvider } from "@/modules/email";
import { NotificationRepository } from "./repository";
import { NotificationService } from "./service";

export function createNotificationService(deps: {
  db: AppDatabase;
  emailProvider?: EmailProvider;
}): NotificationService {
  const repository = new NotificationRepository(deps.db);
  const provider = deps.emailProvider ?? createEmailProvider();
  return new NotificationService(repository, provider);
}

let defaultService: NotificationService | null = null;

export function getNotificationService(): NotificationService {
  if (!defaultService) {
    defaultService = createNotificationService({
      db: getDb(),
      emailProvider: createEmailProvider(),
    });
  }
  return defaultService;
}

export * from "./constants";
export * from "./errors";
export * from "./schemas";
export * from "./repository";
export * from "./service";
