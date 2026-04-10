import React from "react";
import Link from "next/link";

const links = [
  { href: "/", label: "Dashboard" },
  { href: "/jobs", label: "Jobs" },
  { href: "/chat", label: "Chat" },
  { href: "/connections", label: "Connections" },
  { href: "/memory", label: "Memory" },
  { href: "/tasks", label: "Tasks" },
];

export function Nav({ currentPath, onImportClick }: {
  currentPath?: string;
  onImportClick?: () => void;
}) {
  return (
    <nav className="nav">
      <span className="nav__brand">Vantage</span>
      <div className="nav__links">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={`nav__link ${currentPath === link.href ? "nav__link--active" : ""}`}
          >
            {link.label}
          </Link>
        ))}
      </div>
      {onImportClick ? (
        <button type="button" className="btn--ghost" onClick={onImportClick}>
          + Import Job
        </button>
      ) : null}
    </nav>
  );
}
