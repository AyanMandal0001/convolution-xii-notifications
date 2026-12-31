"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavBar() {
  const pathname = usePathname();

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link href="/dashboard" className="brand">
          <span>Convolution XII</span>
          <span className="brand-pill">Mock Email Mode</span>
        </Link>
        <nav className="nav-links" aria-label="Primary navigation">
          <Link
            href="/dashboard"
            className={`nav-link${pathname === "/dashboard" ? " active" : ""}`}
          >
            Dashboard
          </Link>
          <Link
            href="/inbox"
            className={`nav-link${pathname === "/inbox" ? " active" : ""}`}
          >
            Inbox
          </Link>
        </nav>
      </div>
    </header>
  );
}
