"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Add a link here as each module ships.
const links = [{ href: "/dashboard", label: "Dashboard" }];

export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 md:flex-col">
      {links.map(({ href, label }) => (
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
