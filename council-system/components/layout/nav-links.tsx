"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@/lib/auth";

// Who sees each link. RLS and page guards enforce the same thing; this only hides dead ends.
const links: { href: string; label: string; min: "member" | "staff" | "admin" }[] = [
  { href: "/dashboard", label: "Dashboard", min: "member" },
  { href: "/events", label: "Events", min: "staff" },
  { href: "/finance", label: "Finance", min: "staff" },
  { href: "/expenses", label: "Expenses", min: "staff" },
  { href: "/members", label: "Members", min: "staff" },
  { href: "/officers", label: "Officers", min: "staff" },
  { href: "/semesters", label: "Semesters", min: "staff" },
  { href: "/announcements", label: "Announcements", min: "member" },
  { href: "/reminders", label: "Reminders", min: "staff" },
  { href: "/resolutions", label: "Resolutions", min: "member" },
  { href: "/reports", label: "Reports", min: "staff" },
  { href: "/audit", label: "Audit log", min: "staff" },
  { href: "/settings", label: "Settings", min: "admin" },
];

const allowed = (min: string, role: Role) => min === "member" || (min === "staff" ? role !== "member" : role === "admin");

// One scrollable row on phones, a column on desktop.
export function NavLinks({ role }: { role: Role }) {
  const pathname = usePathname();
  return (
    <nav className="-mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:flex-col md:overflow-visible md:px-0">
      {links
        .filter((l) => allowed(l.min, role))
        .map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname.startsWith(href) ? "page" : undefined}
            className="shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-sm hover:bg-white/10 aria-[current=page]:bg-white/20"
          >
            {label}
          </Link>
        ))}
    </nav>
  );
}
