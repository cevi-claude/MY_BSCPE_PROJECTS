"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { formatPeso } from "@/lib/format";
import { NativeSelect } from "@/components/ui/native-select";
import { SearchField } from "@/components/ui/search-field";
import type { MemberFields } from "./member-form";

const norm = (s: string | null) => (s ?? "").toLowerCase();
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

// Roster as tappable rows (no table, so it fits a phone). Search + section filter run in the browser.
// ponytail: filters in the browser. Fine for a council roster (hundreds); move to server queries past ~5k.
export type RosterRow = MemberFields & { owedCents: number; linked: boolean; position?: string };

const STATUS = {
  active: ["Active", (m: RosterRow) => m.active],
  owes: ["Owes money", (m: RosterRow) => m.owedCents > 0],
  unsigned: ["Not signed up", (m: RosterRow) => m.active && !m.linked],
  inactive: ["Inactive", (m: RosterRow) => !m.active],
  all: ["Everyone", () => true],
} as const;

export function MemberTable({ members }: { members: RosterRow[] }) {
  const [q, setQ] = useState("");
  const [section, setSection] = useState("");
  const [status, setStatus] = useState<keyof typeof STATUS>("active");
  const sections = [...new Set(members.map((m) => m.section).filter(Boolean))].sort() as string[];
  const needle = q.trim().toLowerCase();
  const shown = members.filter(
    (m) =>
      STATUS[status][1](m) &&
      (!section || m.section === section) &&
      (!needle || norm(m.full_name).includes(needle) || norm(m.id_number).includes(needle) || norm(m.email).includes(needle)),
  );

  return (
    <div className="grid gap-3">
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <SearchField value={q} onChange={setQ} placeholder="Search name, ID number or email" label="Search members" />
        <div className="grid grid-cols-2 gap-2 sm:w-96">
          <NativeSelect value={status} onChange={(e) => setStatus(e.target.value as keyof typeof STATUS)} aria-label="Filter by status" className="bg-card">
            {Object.entries(STATUS).map(([k, [label]]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </NativeSelect>
          <NativeSelect value={section} onChange={(e) => setSection(e.target.value)} aria-label="Filter by section" className="bg-card">
            <option value="">All sections</option>
            {sections.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <p className="px-0.5 text-sm text-muted-foreground">
        {shown.length === members.length ? `${members.length} members` : `${shown.length} of ${members.length} members`}
      </p>

      <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
        {shown.map((m) => (
          <li key={m.id}>
            <Link href={`/members/${m.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface">
              <span aria-hidden className="grid size-10 flex-none place-items-center rounded-xl bg-brand-soft text-sm font-bold text-brand-strong">{initials(m.full_name)}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate font-semibold">{m.full_name}</span>
                  {m.position && <span className="flex-none rounded-full bg-brand-soft px-2 py-px text-xs font-bold text-brand-strong">{m.position}</span>}
                </span>
                <span className="block truncate text-sm text-muted-foreground">
                  {[m.id_number, m.section, m.year_level].filter(Boolean).join(" · ")}
                </span>
                <span className={`block truncate text-xs ${m.linked ? "font-semibold text-paid" : "text-muted-foreground"}`}>
                  {m.linked ? "Signed up" : m.email ? "Email added, not signed up" : "No email yet"}
                </span>
              </span>
              {!m.active && <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-bold text-muted-foreground">Inactive</span>}
              {m.owedCents > 0 && <span className="rounded-full bg-owed-soft px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-owed tabular-nums">{formatPeso(m.owedCents)}</span>}
              <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
        {shown.length === 0 && (
          <li className="px-4 py-8 text-center text-sm text-muted-foreground">
            {members.length ? "No one matches. Try another name, section or status." : "No members yet. Add one above or import a CSV."}
          </li>
        )}
      </ul>
    </div>
  );
}
