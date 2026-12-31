import { MockEmailProvider, type MockEmailProviderOptions } from "./mock-provider";
import type { EmailProvider } from "./types";

export type SupportedEmailProviderName = "mock";

export function createEmailProvider(
  providerName: string = process.env.EMAIL_PROVIDER ?? "mock",
  mockOptions?: MockEmailProviderOptions,
): EmailProvider {
  const normalized = providerName.trim().toLowerCase();

  switch (normalized) {
    case "mock": {
      const failRateRaw = Number(process.env.MOCK_EMAIL_FAIL_RATE ?? "0");
      const failRate = Number.isFinite(failRateRaw) ? failRateRaw : 0;
      const alwaysFail =
        (process.env.MOCK_EMAIL_ALWAYS_FAIL ?? "false").toLowerCase() === "true";

      return new MockEmailProvider({
        alwaysFail,
        failRate,
        ...mockOptions,
      });
    }

    case "resend":
    case "ses":
      throw new Error(
        `Email provider "${normalized}" is not enabled in this local testing build. ` +
          `Implement EmailProvider in src/modules/email/providers/${normalized}-provider.ts and register it here.`,
      );

    default:
      throw new Error(
        `Unsupported EMAIL_PROVIDER "${providerName}". Supported providers: mock.`,
      );
  }
}

export * from "./types";
export * from "./mock-provider";
export * from "./templates";
