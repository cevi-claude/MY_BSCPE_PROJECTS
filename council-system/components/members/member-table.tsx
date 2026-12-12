"use client";

import Link from "next/link";
import { useState } from "react";
import { formatPeso } from "@/lib/format";
import { Chip, Initials } from "@/components/dashboard/parts";
import { NativeSelect } from "@/components/ui/native-select";
import { SearchField } from "@/components/ui/search-field";
import type { MemberFields } from "./member-form";

const norm = (s: string | null) => (s ?? "").toLowerCase();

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
      <div className="flex gap-2 overflow-x-auto pb-0.5" role="group" aria-label="Filter by status">
        {Object.entries(STATUS).map(([k, [label, test]]) => (
          <button
            key={k}
            type="button"
            aria-pressed={status === k}
            onClick={() => setStatus(k as keyof typeof STATUS)}
            className="flex h-10 flex-none items-center rounded-full border border-input bg-card px-3.5 text-[13px] font-bold whitespace-nowrap aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            {label} <span className="ml-1.5 font-semibold opacity-70 tabular-nums">{members.filter(test).length}</span>
          </button>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <SearchField value={q} onChange={setQ} placeholder="Search name, ID number or email" label="Search members" />
        <NativeSelect value={section} onChange={(e) => setSection(e.target.value)} aria-label="Filter by section" className="bg-card">
          <option value="">All sections</option>
          {sections.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </NativeSelect>
      </div>
      <p className="px-0.5 text-sm text-muted-foreground">
        {shown.length === members.length ? `${members.length} members` : `${shown.length} of ${members.length} members`}
      </p>

      <ul className="divide-y overflow-hidden rounded-card bg-card shadow-card">
        {shown.map((m) => (
          <li key={m.id}>
            <Link href={`/members/${m.id}`} className="flex items-center gap-3 px-[18px] py-[11px] hover:bg-muted">
              <Initials name={m.full_name} />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[15px] font-semibold">{m.full_name}</span>
                  {m.position && <Chip tone="brand">{m.position}</Chip>}
                  {m.active && !m.linked && <Chip tone="warn">{m.email ? "Not signed up" : "No email"}</Chip>}
                  {!m.active && <Chip tone="muted">Inactive</Chip>}
                </span>
                <span className="block truncate text-[13px] text-muted-foreground">
                  {[m.id_number, m.section, m.year_level].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className={`text-[15px] font-bold whitespace-nowrap tabular-nums ${m.owedCents > 0 ? "text-owed" : "text-faint"}`}>{formatPeso(m.owedCents)}</span>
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
