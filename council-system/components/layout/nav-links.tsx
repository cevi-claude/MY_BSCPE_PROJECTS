"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Add a link here as each module ships.
const links = [
  { href: "/dashboard", label: "Dashboard", staff: false },
  { href: "/announcements", label: "Announcements", staff: false },
  { href: "/reminders", label: "Reminders", staff: true },
  { href: "/resolutions", label: "Resolutions", staff: false },
  { href: "/events", label: "Events", staff: true },
  { href: "/finance", label: "Finance", staff: true },
  { href: "/expenses", label: "Expenses", staff: true },
  { href: "/members", label: "Members", staff: true },
  { href: "/officers", label: "Officers", staff: true },
  { href: "/semesters", label: "Semesters", staff: true },
  { href: "/reports", label: "Reports", staff: true },
];

export function NavLinks({ staff }: { staff: boolean }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-wrap gap-1 md:flex-col">
      {links
        .filter((l) => staff || !l.staff)
        .map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname.startsWith(href) ? "page" : undefined}
            className="rounded-md px-3 py-1.5 text-sm hover:bg-white/10 aria-[current=page]:bg-white/20"
          >
            {label}
          </Link>
        ))}
    </nav>
  );
}
