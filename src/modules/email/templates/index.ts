import { escapeHtml, renderEmailLayout, renderTextLayout } from "./layout";

export type TemplateNotificationType =
  | "email_verification"
  | "welcome"
  | "team_invitation"
  | "team_invitation_accepted"
  | "registration_confirmation"
  | "deadline_reminder"
  | "result_announcement";

export interface RenderedEmailTemplate {
  subject: string;
  html: string;
  text: string;
  inAppTitle: string;
  inAppMessage: string;
}

export interface TemplateContextMap {
  email_verification: {
    recipientName: string;
    verificationToken: string;
    verificationUrl: string;
    expiresInHours: number;
  };
  welcome: {
    recipientName: string;
    handle: string;
    dashboardUrl: string;
  };
  team_invitation: {
    recipientName: string;
    inviterName: string;
    teamName: string;
    teamCode: string;
    eventName: string;
    acceptUrl: string;
  };
  team_invitation_accepted: {
    recipientName: string;
    acceptedByName: string;
    teamName: string;
    teamCode: string;
    eventName: string;
    teamUrl: string;
  };
  registration_confirmation: {
    recipientName: string;
    eventName: string;
    teamName?: string;
    registrationCode: string;
    eventDate: string;
    portalUrl: string;
  };
  deadline_reminder: {
    recipientName: string;
    eventName: string;
    milestone: string;
    deadlineAt: string;
    hoursRemaining: number;
    submissionUrl: string;
  };
  result_announcement: {
    recipientName: string;
    eventName: string;
    teamName?: string;
    standing: string;
    remarks: string;
    resultsUrl: string;
  };
}

export function renderNotificationTemplate<T extends TemplateNotificationType>(
  type: T,
  ctx: TemplateContextMap[T],
): RenderedEmailTemplate {
  switch (type) {
    case "email_verification": {
      const c = ctx as TemplateContextMap["email_verification"];
      const heading = "Verify your email address";
      const metaRows = [
        { label: "Verification token", value: c.verificationToken },
        { label: "Expires in", value: `${c.expiresInHours} hours` },
      ];
      return {
        subject: "Verify your email — Convolution XII",
        inAppTitle: "Email verification required",
        inAppMessage: `Please confirm your email address using token ${c.verificationToken} within ${c.expiresInHours} hours.`,
        html: renderEmailLayout({
          preheader: "Confirm your synthetic Convolution XII email address.",
          badge: "Verification",
          heading,
          recipientName: c.recipientName,
          bodyHtml: `<p style="margin:0 0 12px;">Thanks for joining Convolution XII. Confirm your demo email address to unlock team formation and event registration.</p>`,
          metaRows,
          ctaLabel: "Verify Email Address",
          ctaUrl: c.verificationUrl,
        }),
        text: renderTextLayout({
          badge: "Verification",
          heading,
          recipientName: c.recipientName,
          paragraphs: [
            "Thanks for joining Convolution XII. Confirm your demo email address to unlock team formation and event registration.",
          ],
          metaRows,
          ctaLabel: "Verify Email Address",
          ctaUrl: c.verificationUrl,
        }),
      };
    }

    case "welcome": {
      const c = ctx as TemplateContextMap["welcome"];
      const heading = "Welcome to Convolution XII!";
      const metaRows = [{ label: "Participant handle", value: `@${c.handle}` }];
      return {
        subject: "Welcome to Convolution XII",
        inAppTitle: "Welcome to Convolution XII",
        inAppMessage: `Your demo profile (@${c.handle}) is ready. Explore events, form teams, and track updates here.`,
        html: renderEmailLayout({
          preheader: "Your Convolution XII demo participant account is ready.",
          badge: "Welcome",
          heading,
          recipientName: c.recipientName,
          bodyHtml: `<p style="margin:0 0 12px;">Your synthetic Convolution XII participant account is now active. You can browse tracks, invite teammates, and receive live event updates right in your inbox.</p>`,
          metaRows,
          ctaLabel: "Open Participant Portal",
          ctaUrl: c.dashboardUrl,
        }),
        text: renderTextLayout({
          badge: "Welcome",
          heading,
          recipientName: c.recipientName,
          paragraphs: [
            "Your synthetic Convolution XII participant account is now active. You can browse tracks, invite teammates, and receive live event updates right in your inbox.",
          ],
          metaRows,
          ctaLabel: "Open Participant Portal",
          ctaUrl: c.dashboardUrl,
        }),
      };
    }

    case "team_invitation": {
      const c = ctx as TemplateContextMap["team_invitation"];
      const heading = `You're invited to join ${c.teamName}`;
      const metaRows = [
        { label: "Team", value: `${c.teamName} (${c.teamCode})` },
        { label: "Event", value: c.eventName },
        { label: "Invited by", value: c.inviterName },
      ];
      return {
        subject: `Team Invitation: ${c.teamName} — Convolution XII`,
        inAppTitle: `Team invitation from ${c.teamName}`,
        inAppMessage: `${c.inviterName} invited you to join ${c.teamName} (${c.teamCode}) for ${c.eventName}.`,
        html: renderEmailLayout({
          preheader: `${c.inviterName} invited you to join ${c.teamName}.`,
          badge: "Team Invite",
          heading,
          recipientName: c.recipientName,
          bodyHtml: `<p style="margin:0 0 12px;"><strong>${escapeHtml(c.inviterName)}</strong> has invited you to collaborate on team <strong>${escapeHtml(c.teamName)}</strong> for <strong>${escapeHtml(c.eventName)}</strong>.</p>`,
          metaRows,
          ctaLabel: "Accept Team Invitation",
          ctaUrl: c.acceptUrl,
        }),
        text: renderTextLayout({
          badge: "Team Invite",
          heading,
          recipientName: c.recipientName,
          paragraphs: [
            `${c.inviterName} has invited you to collaborate on team ${c.teamName} for ${c.eventName}.`,
          ],
          metaRows,
          ctaLabel: "Accept Team Invitation",
          ctaUrl: c.acceptUrl,
        }),
      };
    }

    case "team_invitation_accepted": {
      const c = ctx as TemplateContextMap["team_invitation_accepted"];
      const heading = `${c.acceptedByName} joined ${c.teamName}`;
      const metaRows = [
        { label: "Team", value: `${c.teamName} (${c.teamCode})` },
        { label: "Event", value: c.eventName },
        { label: "New member", value: c.acceptedByName },
      ];
      return {
        subject: `Invitation Accepted: ${c.acceptedByName} joined ${c.teamName}`,
        inAppTitle: `${c.acceptedByName} accepted your invite`,
        inAppMessage: `${c.acceptedByName} joined team ${c.teamName} (${c.teamCode}) for ${c.eventName}.`,
        html: renderEmailLayout({
          preheader: `${c.acceptedByName} accepted your invitation to ${c.teamName}.`,
          badge: "Team Update",
          heading,
          recipientName: c.recipientName,
          bodyHtml: `<p style="margin:0 0 12px;">Good news! <strong>${escapeHtml(c.acceptedByName)}</strong> accepted the invitation and is now part of <strong>${escapeHtml(c.teamName)}</strong>.</p>`,
          metaRows,
          ctaLabel: "View Team Roster",
          ctaUrl: c.teamUrl,
        }),
        text: renderTextLayout({
          badge: "Team Update",
          heading,
          recipientName: c.recipientName,
          paragraphs: [
            `Good news! ${c.acceptedByName} accepted the invitation and is now part of ${c.teamName}.`,
          ],
          metaRows,
          ctaLabel: "View Team Roster",
          ctaUrl: c.teamUrl,
        }),
      };
    }

    case "registration_confirmation": {
      const c = ctx as TemplateContextMap["registration_confirmation"];
      const heading = `Registration confirmed for ${c.eventName}`;
      const metaRows = [
        { label: "Event", value: c.eventName },
        { label: "Registration code", value: c.registrationCode },
        { label: "Team", value: c.teamName ?? "Individual entry" },
        { label: "Event schedule", value: c.eventDate },
      ];
      return {
        subject: `Registration Confirmed: ${c.eventName}`,
        inAppTitle: `Registration confirmed: ${c.eventName}`,
        inAppMessage: `Code ${c.registrationCode} is active for ${c.eventName}${c.teamName ? ` (Team ${c.teamName})` : ""}.`,
        html: renderEmailLayout({
          preheader: `Your registration code ${c.registrationCode} is confirmed.`,
          badge: "Registration",
          heading,
          recipientName: c.recipientName,
          bodyHtml: `<p style="margin:0 0 12px;">Your spot in <strong>${escapeHtml(c.eventName)}</strong> is confirmed. Keep the registration code below handy for check-in during the demo event.</p>`,
          metaRows,
          ctaLabel: "View Registration Details",
          ctaUrl: c.portalUrl,
        }),
        text: renderTextLayout({
          badge: "Registration",
          heading,
          recipientName: c.recipientName,
          paragraphs: [
            `Your spot in ${c.eventName} is confirmed. Keep the registration code below handy for check-in during the demo event.`,
          ],
          metaRows,
          ctaLabel: "View Registration Details",
          ctaUrl: c.portalUrl,
        }),
      };
    }

    case "deadline_reminder": {
      const c = ctx as TemplateContextMap["deadline_reminder"];
      const heading = `Deadline reminder: ${c.eventName}`;
      const metaRows = [
        { label: "Event", value: c.eventName },
        { label: "Milestone", value: c.milestone },
        { label: "Due", value: c.deadlineAt },
        { label: "Time remaining", value: `${c.hoursRemaining} hours` },
      ];
      return {
        subject: `Reminder (${c.hoursRemaining}h left): ${c.milestone} — ${c.eventName}`,
        inAppTitle: `Deadline in ${c.hoursRemaining}h: ${c.eventName}`,
        inAppMessage: `${c.milestone} for ${c.eventName} closes at ${c.deadlineAt}.`,
        html: renderEmailLayout({
          preheader: `${c.milestone} closes in ${c.hoursRemaining} hours.`,
          badge: "Deadline Reminder",
          heading,
          recipientName: c.recipientName,
          bodyHtml: `<p style="margin:0 0 12px;">This is a friendly reminder that <strong>${escapeHtml(c.milestone)}</strong> for <strong>${escapeHtml(c.eventName)}</strong> closes in <strong>${escapeHtml(String(c.hoursRemaining))} hours</strong>.</p>`,
          metaRows,
          ctaLabel: "Review Submission",
          ctaUrl: c.submissionUrl,
        }),
        text: renderTextLayout({
          badge: "Deadline Reminder",
          heading,
          recipientName: c.recipientName,
          paragraphs: [
            `This is a friendly reminder that ${c.milestone} for ${c.eventName} closes in ${c.hoursRemaining} hours.`,
          ],
          metaRows,
          ctaLabel: "Review Submission",
          ctaUrl: c.submissionUrl,
        }),
      };
    }

    case "result_announcement": {
      const c = ctx as TemplateContextMap["result_announcement"];
      const heading = `Results published: ${c.eventName}`;
      const metaRows = [
        { label: "Event", value: c.eventName },
        { label: "Entry", value: c.teamName ?? c.recipientName },
        { label: "Standing", value: c.standing },
      ];
      return {
        subject: `Results Announced: ${c.eventName} — ${c.standing}`,
        inAppTitle: `Results out: ${c.eventName}`,
        inAppMessage: `${c.teamName ? `${c.teamName} finished as ` : "Result: "}${c.standing} in ${c.eventName}. ${c.remarks}`,
        html: renderEmailLayout({
          preheader: `Official results for ${c.eventName} are now available.`,
          badge: "Results",
          heading,
          recipientName: c.recipientName,
          bodyHtml: `
            <p style="margin:0 0 12px;">The judges have finalized the scores for <strong>${escapeHtml(c.eventName)}</strong>. Here is your published standing:</p>
            <p style="margin:0 0 12px;padding:12px 14px;background:#eff6ff;border-left:4px solid #1d4ed8;border-radius:4px;color:#1e3a8a;"><strong>${escapeHtml(c.standing)}</strong> — ${escapeHtml(c.remarks)}</p>`,
          metaRows,
          ctaLabel: "View Full Results",
          ctaUrl: c.resultsUrl,
        }),
        text: renderTextLayout({
          badge: "Results",
          heading,
          recipientName: c.recipientName,
          paragraphs: [
            `The judges have finalized the scores for ${c.eventName}.`,
            `Standing: ${c.standing}`,
            c.remarks,
          ],
          metaRows,
          ctaLabel: "View Full Results",
          ctaUrl: c.resultsUrl,
        }),
      };
    }
  }
}
