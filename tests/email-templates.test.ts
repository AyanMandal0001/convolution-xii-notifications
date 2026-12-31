import { describe, expect, it } from "vitest";
import {
  renderNotificationTemplate,
  type TemplateNotificationType,
} from "@/modules/email";

describe("email templates", () => {
  it("renders attractive HTML and plain text for every notification type", () => {
    const samples: Record<TemplateNotificationType, unknown> = {
      email_verification: {
        recipientName: "Meera <Demo>",
        verificationToken: "VERIFY-1234",
        verificationUrl: "https://convolution-xii.example/verify?token=VERIFY-1234",
        expiresInHours: 24,
      },
      welcome: {
        recipientName: "Aarav Sen (Demo)",
        handle: "aarav-demo",
        dashboardUrl: "https://convolution-xii.example/dashboard",
      },
      team_invitation: {
        recipientName: "Meera Das (Demo)",
        inviterName: "Aarav Sen (Demo)",
        teamName: "Quantum Drift",
        teamCode: "CXII-QD-101",
        eventName: "Algorithmic Showdown",
        acceptUrl: "https://convolution-xii.example/invitations/accept?token=INV-1",
      },
      team_invitation_accepted: {
        recipientName: "Aarav Sen (Demo)",
        acceptedByName: "Meera Das (Demo)",
        teamName: "Quantum Drift",
        teamCode: "CXII-QD-101",
        eventName: "Algorithmic Showdown",
        teamUrl: "https://convolution-xii.example/teams/CXII-QD-101",
      },
      registration_confirmation: {
        recipientName: "Aarav Sen (Demo)",
        eventName: "Algorithmic Showdown",
        teamName: "Quantum Drift",
        registrationCode: "CXII-REG-ALGO-1",
        eventDate: "January 18, 2027",
        portalUrl: "https://convolution-xii.example/registrations/CXII-REG-ALGO-1",
      },
      deadline_reminder: {
        recipientName: "Rohan Ghosh (Demo)",
        eventName: "Analog Design Sprint",
        milestone: "Schematic Upload",
        deadlineAt: "2026-12-30 18:00 IST",
        hoursRemaining: 12,
        submissionUrl: "https://convolution-xii.example/submissions",
      },
      result_announcement: {
        recipientName: "Rohan Ghosh (Demo)",
        eventName: "Analog Design Sprint",
        teamName: "Circuit Breakers",
        standing: "Winner — 1st Place",
        remarks: "Excellent noise floor and clean layout.",
        resultsUrl: "https://convolution-xii.example/results",
      },
    };

    for (const [type, ctx] of Object.entries(samples) as Array<
      [TemplateNotificationType, never]
    >) {
      const rendered = renderNotificationTemplate(type, ctx);
      expect(rendered.subject.length).toBeGreaterThan(5);
      expect(rendered.inAppTitle.length).toBeGreaterThan(3);
      expect(rendered.inAppMessage.length).toBeGreaterThan(10);
      expect(rendered.html).toContain("<!doctype html>");
      expect(rendered.html).toContain("Convolution XII");
      expect(rendered.text).toContain("CONVOLUTION XII");
      expect(rendered.text).toContain("No real email was sent");
    }
  });

  it("escapes HTML special characters in recipient names", () => {
    const rendered = renderNotificationTemplate("welcome", {
      recipientName: '<script>alert("xss")</script>',
      handle: "safe-demo",
      dashboardUrl: "https://convolution-xii.example/dashboard",
    });

    expect(rendered.html).not.toContain('<script>alert("xss")</script>');
    expect(rendered.html).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");
  });
});
