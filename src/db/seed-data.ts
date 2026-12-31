import {
  emailDeliveryAttempts,
  emailJobs,
  inAppNotifications,
  invitations,
  registrations,
  teams,
  users,
} from "./schema";
import type { AppDatabase } from "./index";

export const SEED_IDS = {
  users: {
    aarav: "11111111-1111-4111-8111-111111111101",
    meera: "11111111-1111-4111-8111-111111111102",
    rohan: "11111111-1111-4111-8111-111111111103",
    ananya: "11111111-1111-4111-8111-111111111104",
  },
  teams: {
    quantumDrift: "22222222-2222-4222-8222-222222222201",
    circuitBreakers: "22222222-2222-4222-8222-222222222202",
  },
  invitations: {
    meeraToQuantum: "33333333-3333-4333-8333-333333333301",
    ananyaToCircuit: "33333333-3333-4333-8333-333333333302",
  },
  registrations: {
    aaravHackathon: "44444444-4444-4444-8444-444444444401",
    rohanCircuits: "44444444-4444-4444-8444-444444444402",
  },
  notifications: {
    aaravWelcome: "55555555-5555-4555-8555-555555555501",
    aaravRegistration: "55555555-5555-4555-8555-555555555502",
    meeraInvite: "55555555-5555-4555-8555-555555555503",
    rohanDeadline: "55555555-5555-4555-8555-555555555504",
  },
  emailJobs: {
    sentWelcome: "66666666-6666-4666-8666-666666666601",
    queuedRegistration: "66666666-6666-4666-8666-666666666602",
    failedInvite: "66666666-6666-4666-8666-666666666603",
    queuedDeadline: "66666666-6666-4666-8666-666666666604",
  },
} as const;

export async function resetDatabase(db: AppDatabase): Promise<void> {
  // Delete in dependency order so it works cleanly with foreign keys
  await db.delete(emailDeliveryAttempts);
  await db.delete(emailJobs);
  await db.delete(inAppNotifications);
  await db.delete(registrations);
  await db.delete(invitations);
  await db.delete(teams);
  await db.delete(users);
}

export async function seedDatabase(
  db: AppDatabase,
  options: { reset?: boolean } = {},
): Promise<{
  usersCount: number;
  teamsCount: number;
  invitationsCount: number;
  registrationsCount: number;
  notificationsCount: number;
  emailJobsCount: number;
}> {
  if (options.reset) {
    await resetDatabase(db);
  }

  const now = new Date("2026-12-20T10:00:00.000Z");
  const earlier = new Date("2026-12-19T14:30:00.000Z");

  await db
    .insert(users)
    .values([
      {
        id: SEED_IDS.users.aarav,
        email: "aarav.sen@convolution-xii.example",
        fullName: "Aarav Sen (Demo)",
        handle: "aarav-demo",
        role: "team_lead",
        emailVerified: true,
        emailVerifiedAt: earlier,
        createdAt: earlier,
      },
      {
        id: SEED_IDS.users.meera,
        email: "meera.das@convolution-xii.example",
        fullName: "Meera Das (Demo)",
        handle: "meera-demo",
        role: "participant",
        emailVerified: false,
        emailVerifiedAt: null,
        createdAt: earlier,
      },
      {
        id: SEED_IDS.users.rohan,
        email: "rohan.ghosh@convolution-xii.example",
        fullName: "Rohan Ghosh (Demo)",
        handle: "rohan-demo",
        role: "team_lead",
        emailVerified: true,
        emailVerifiedAt: earlier,
        createdAt: earlier,
      },
      {
        id: SEED_IDS.users.ananya,
        email: "ananya.roy@convolution-xii.example",
        fullName: "Ananya Roy (Demo)",
        handle: "ananya-demo",
        role: "participant",
        emailVerified: false,
        emailVerifiedAt: null,
        createdAt: now,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(teams)
    .values([
      {
        id: SEED_IDS.teams.quantumDrift,
        name: "Quantum Drift",
        code: "CXII-QD-101",
        eventName: "Algorithmic Showdown",
        ownerId: SEED_IDS.users.aarav,
        createdAt: earlier,
      },
      {
        id: SEED_IDS.teams.circuitBreakers,
        name: "Circuit Breakers",
        code: "CXII-CB-204",
        eventName: "Analog Design Sprint",
        ownerId: SEED_IDS.users.rohan,
        createdAt: earlier,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(invitations)
    .values([
      {
        id: SEED_IDS.invitations.meeraToQuantum,
        teamId: SEED_IDS.teams.quantumDrift,
        inviterId: SEED_IDS.users.aarav,
        inviteeUserId: SEED_IDS.users.meera,
        inviteeEmail: "meera.das@convolution-xii.example",
        status: "pending",
        token: "demo-invite-quantum-meera-001",
        createdAt: now,
      },
      {
        id: SEED_IDS.invitations.ananyaToCircuit,
        teamId: SEED_IDS.teams.circuitBreakers,
        inviterId: SEED_IDS.users.rohan,
        inviteeUserId: SEED_IDS.users.ananya,
        inviteeEmail: "ananya.roy@convolution-xii.example",
        status: "accepted",
        token: "demo-invite-circuit-ananya-002",
        respondedAt: now,
        createdAt: earlier,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(registrations)
    .values([
      {
        id: SEED_IDS.registrations.aaravHackathon,
        userId: SEED_IDS.users.aarav,
        teamId: SEED_IDS.teams.quantumDrift,
        eventName: "Algorithmic Showdown",
        status: "confirmed",
        registrationCode: "CXII-REG-ALGO-1001",
        registeredAt: earlier,
      },
      {
        id: SEED_IDS.registrations.rohanCircuits,
        userId: SEED_IDS.users.rohan,
        teamId: SEED_IDS.teams.circuitBreakers,
        eventName: "Analog Design Sprint",
        status: "confirmed",
        registrationCode: "CXII-REG-ANLG-2002",
        registeredAt: now,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(inAppNotifications)
    .values([
      {
        id: SEED_IDS.notifications.aaravWelcome,
        userId: SEED_IDS.users.aarav,
        type: "welcome",
        title: "Welcome to Convolution XII",
        message: "Your synthetic participant profile is active. Explore events and form a team.",
        metadata: { seeded: true },
        isRead: true,
        readAt: now,
        createdAt: earlier,
      },
      {
        id: SEED_IDS.notifications.aaravRegistration,
        userId: SEED_IDS.users.aarav,
        type: "registration_confirmation",
        title: "Registration confirmed: Algorithmic Showdown",
        message: "Team Quantum Drift is confirmed with registration code CXII-REG-ALGO-1001.",
        metadata: {
          seeded: true,
          eventName: "Algorithmic Showdown",
          registrationCode: "CXII-REG-ALGO-1001",
        },
        isRead: false,
        readAt: null,
        createdAt: now,
      },
      {
        id: SEED_IDS.notifications.meeraInvite,
        userId: SEED_IDS.users.meera,
        type: "team_invitation",
        title: "Team invitation from Quantum Drift",
        message: "Aarav Sen (Demo) invited you to join Quantum Drift for Algorithmic Showdown.",
        metadata: {
          seeded: true,
          teamName: "Quantum Drift",
          inviterName: "Aarav Sen (Demo)",
        },
        isRead: false,
        readAt: null,
        createdAt: now,
      },
      {
        id: SEED_IDS.notifications.rohanDeadline,
        userId: SEED_IDS.users.rohan,
        type: "deadline_reminder",
        title: "Upcoming deadline: Analog Design Sprint",
        message: "Schematic submission closes in 24 hours. Review your draft before the cutoff.",
        metadata: {
          seeded: true,
          eventName: "Analog Design Sprint",
          deadlineAt: "2026-12-29T18:00:00Z",
        },
        isRead: false,
        readAt: null,
        createdAt: now,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(emailJobs)
    .values([
      {
        id: SEED_IDS.emailJobs.sentWelcome,
        userId: SEED_IDS.users.aarav,
        notificationId: SEED_IDS.notifications.aaravWelcome,
        recipientEmail: "aarav.sen@convolution-xii.example",
        recipientName: "Aarav Sen (Demo)",
        type: "welcome",
        subject: "Welcome to Convolution XII",
        htmlBody: "<p>Welcome to Convolution XII, Aarav Sen (Demo)!</p>",
        textBody: "Welcome to Convolution XII, Aarav Sen (Demo)!",
        templateData: { seeded: true },
        status: "sent",
        attemptCount: 1,
        maxAttempts: 3,
        providerMessageId: "mock-seed-0001",
        lastAttemptAt: earlier,
        sentAt: earlier,
        createdAt: earlier,
        updatedAt: earlier,
      },
      {
        id: SEED_IDS.emailJobs.queuedRegistration,
        userId: SEED_IDS.users.aarav,
        notificationId: SEED_IDS.notifications.aaravRegistration,
        recipientEmail: "aarav.sen@convolution-xii.example",
        recipientName: "Aarav Sen (Demo)",
        type: "registration_confirmation",
        subject: "Registration Confirmed: Algorithmic Showdown",
        htmlBody:
          "<p>Your registration CXII-REG-ALGO-1001 for Algorithmic Showdown is confirmed.</p>",
        textBody:
          "Your registration CXII-REG-ALGO-1001 for Algorithmic Showdown is confirmed.",
        templateData: { seeded: true, registrationCode: "CXII-REG-ALGO-1001" },
        status: "queued",
        attemptCount: 0,
        maxAttempts: 3,
        simulateFailure: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: SEED_IDS.emailJobs.failedInvite,
        userId: SEED_IDS.users.meera,
        notificationId: SEED_IDS.notifications.meeraInvite,
        recipientEmail: "meera.das@convolution-xii.example",
        recipientName: "Meera Das (Demo)",
        type: "team_invitation",
        subject: "You're invited to join Quantum Drift at Convolution XII",
        htmlBody:
          "<p>Aarav Sen (Demo) invited you to join Quantum Drift for Algorithmic Showdown.</p>",
        textBody:
          "Aarav Sen (Demo) invited you to join Quantum Drift for Algorithmic Showdown.",
        templateData: { seeded: true, teamName: "Quantum Drift" },
        status: "failed",
        attemptCount: 1,
        maxAttempts: 3,
        lastError: "Simulated SMTP 421: Temporary mailbox unavailable",
        simulateFailure: false,
        failureReason: null,
        lastAttemptAt: now,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: SEED_IDS.emailJobs.queuedDeadline,
        userId: SEED_IDS.users.rohan,
        notificationId: SEED_IDS.notifications.rohanDeadline,
        recipientEmail: "rohan.ghosh@convolution-xii.example",
        recipientName: "Rohan Ghosh (Demo)",
        type: "deadline_reminder",
        subject: "Deadline Reminder: Analog Design Sprint",
        htmlBody: "<p>Submissions for Analog Design Sprint close in 24 hours.</p>",
        textBody: "Submissions for Analog Design Sprint close in 24 hours.",
        templateData: { seeded: true, eventName: "Analog Design Sprint" },
        status: "queued",
        attemptCount: 0,
        maxAttempts: 3,
        simulateFailure: false,
        createdAt: now,
        updatedAt: now,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(emailDeliveryAttempts)
    .values([
      {
        id: "77777777-7777-4777-8777-777777777701",
        emailJobId: SEED_IDS.emailJobs.sentWelcome,
        attemptNumber: 1,
        provider: "mock",
        status: "sent",
        providerMessageId: "mock-seed-0001",
        errorMessage: null,
        durationMs: 12,
        attemptedAt: earlier,
      },
      {
        id: "77777777-7777-4777-8777-777777777702",
        emailJobId: SEED_IDS.emailJobs.failedInvite,
        attemptNumber: 1,
        provider: "mock",
        status: "failed",
        providerMessageId: null,
        errorMessage: "Simulated SMTP 421: Temporary mailbox unavailable",
        durationMs: 19,
        attemptedAt: now,
      },
    ])
    .onConflictDoNothing();

  return {
    usersCount: 4,
    teamsCount: 2,
    invitationsCount: 2,
    registrationsCount: 2,
    notificationsCount: 4,
    emailJobsCount: 4,
  };
}
