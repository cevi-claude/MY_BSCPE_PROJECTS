import {
  CalendarDays, ChartColumn, History, House, LucideIcon, Megaphone, Receipt, ScrollText, Settings,
  Bell, CalendarClock, UserCog, Users, Wallet,
} from "lucide-react";
import type { Role } from "@/lib/auth";

export type NavItem = { href: string; label: string; short?: string; icon: LucideIcon; min: "member" | "staff" | "admin" };

// One source for the desktop sidebar (grouped) and the phone tab bar + "More" sheet.
// Who sees a link mirrors the page guards and RLS; hiding it just avoids dead ends.
export const NAV_GROUPS: { title: string | null; items: NavItem[] }[] = [
  { title: null, items: [{ href: "/dashboard", label: "Home", icon: House, min: "member" }] },
  {
    title: "Money",
    items: [
      { href: "/finance", label: "Finance", icon: Wallet, min: "staff" },
      { href: "/expenses", label: "Expenses", icon: Receipt, min: "staff" },
    ],
  },
  {
    title: "People",
    items: [
      { href: "/events", label: "Events", icon: CalendarDays, min: "staff" },
      { href: "/members", label: "Members", icon: Users, min: "staff" },
      { href: "/officers", label: "Officers", icon: UserCog, min: "staff" },
      { href: "/semesters", label: "Semesters", icon: CalendarClock, min: "staff" },
    ],
  },
  {
    title: "Comms",
    items: [
      { href: "/announcements", label: "Announcements", short: "News", icon: Megaphone, min: "member" },
      { href: "/reminders", label: "Reminders", icon: Bell, min: "staff" },
    ],
  },
  {
    title: "Records",
    items: [
      { href: "/resolutions", label: "Resolutions", icon: ScrollText, min: "member" },
      { href: "/reports", label: "Reports", icon: ChartColumn, min: "staff" },
      { href: "/audit", label: "Audit log", icon: History, min: "staff" },
    ],
  },
  { title: "Admin", items: [{ href: "/settings", label: "Settings", icon: Settings, min: "admin" }] },
];

export const canSee = (item: NavItem, role: Role) =>
  item.min === "member" || (item.min === "staff" ? role !== "member" : role === "admin");

// Phone tab bar: the 3-4 places each role visits most; everything else lives under "More".
const TABS: Record<"staff" | "member", string[]> = {
  staff: ["/dashboard", "/events", "/finance", "/members"],
  member: ["/dashboard", "/announcements", "/resolutions"],
};
const ALL = NAV_GROUPS.flatMap((g) => g.items);
export const tabsFor = (role: Role) =>
  TABS[role === "member" ? "member" : "staff"].map((h) => ALL.find((i) => i.href === h)!);

export const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + "/");


