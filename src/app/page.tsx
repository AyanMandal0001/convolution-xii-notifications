import Link from "next/link";

export default function HomePage() {
  return (
    <section className="card hero-card">
      <div className="badge badge-info" style={{ marginBottom: 10 }}>
        Local Testing Module · Zero Real Emails
      </div>
      <h1 className="page-title" style={{ fontSize: 28 }}>
        Convolution XII Notification &amp; Email System
      </h1>
      <p className="page-subtitle" style={{ marginTop: 10, fontSize: 15 }}>
        Standalone Next.js module for testing synthetic in-app notifications,
        HTML/text email templates, mock delivery failures, retry limits, and
        delivery statistics backed by PostgreSQL and Drizzle ORM.
      </p>
      <div className="hero-actions">
        <Link href="/dashboard" className="btn btn-primary">
          Open Testing Dashboard
        </Link>
        <Link href="/inbox" className="btn">
          Open In-App Inbox
        </Link>
      </div>
    </section>
  );
}
