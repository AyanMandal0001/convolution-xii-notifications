export const NOTIFICATION_TYPES = [
  "email_verification",
  "welcome",
  "team_invitation",
  "team_invitation_accepted",
  "registration_confirmation",
  "deadline_reminder",
  "result_announcement",
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const EMAIL_JOB_STATUSES = ["queued", "sent", "failed"] as const;
export type EmailJobStatus = (typeof EMAIL_JOB_STATUSES)[number];

export const NOTIFICATION_LABELS: Record<NotificationType, string> = {
  email_verification: "Email Verification",
  welcome: "Welcome Email",
  team_invitation: "Team Invitation",
  team_invitation_accepted: "Invitation Accepted",
  registration_confirmation: "Registration Confirmation",
  deadline_reminder: "Deadline Reminder",
  result_announcement: "Result Announcement",
};

export const NOTIFICATION_DESCRIPTIONS: Record<NotificationType, string> = {
  email_verification: "Sends a synthetic verification token link and inbox prompt.",
  welcome: "Welcomes a synthetic participant profile to Convolution XII.",
  team_invitation: "Creates a pending team invitation and notifies the invitee.",
  team_invitation_accepted: "Marks an invitation accepted and notifies the user.",
  registration_confirmation: "Creates a synthetic event registration and sends confirmation code.",
  deadline_reminder: "Alerts a participant about an approaching submission cutoff.",
  result_announcement: "Publishes event standings and judge remarks.",
};

export function getDefaultMaxAttempts(): number {
  const raw = Number(process.env.EMAIL_MAX_ATTEMPTS ?? "3");
  if (!Number.isInteger(raw) || raw < 1 || raw > 10) {
    return 3;
  }
  return raw;
}

export function getDefaultFromAddress(): string {
  return process.env.EMAIL_FROM_ADDRESS ?? "notifications@convolution-xii.example";
}

export function getDefaultFromName(): string {
  return process.env.EMAIL_FROM_NAME ?? "Convolution XII Notifications";
}
