"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { NativeSelect } from "@/components/ui/native-select";
import { SearchField } from "@/components/ui/search-field";
import type { MemberFields } from "./member-form";

const norm = (s: string | null) => (s ?? "").toLowerCase();
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

// Roster as tappable rows (no table, so it fits a phone). Search + section filter run in the browser.
// ponytail: filters in the browser. Fine for a council roster (hundreds); move to server queries past ~5k.
export function MemberTable({ members }: { members: MemberFields[] }) {
  const [q, setQ] = useState("");
  const [section, setSection] = useState("");
  const sections = [...new Set(members.map((m) => m.section).filter(Boolean))].sort() as string[];
  const needle = q.trim().toLowerCase();
  const shown = members.filter(
    (m) =>
      (!section || m.section === section) &&
      (!needle || norm(m.full_name).includes(needle) || norm(m.id_number).includes(needle)),
  );

  return (
    <div className="grid gap-3">
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_200px]">
        <SearchField value={q} onChange={setQ} placeholder="Search name or ID number" label="Search members" />
        <NativeSelect value={section} onChange={(e) => setSection(e.target.value)} aria-label="Filter by section" className="h-11 rounded-xl bg-card text-base">
          <option value="">All sections</option>
          {sections.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </NativeSelect>
      </div>
      <p className="px-0.5 text-sm text-muted-foreground">
        {shown.length === members.length ? `${members.length} members` : `${shown.length} of ${members.length} members`}
      </p>

      <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
        {shown.map((m) => (
          <li key={m.id}>
            <Link href={`/members/${m.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface">
              <span className="grid size-10 flex-none place-items-center rounded-xl bg-brand-soft text-sm font-bold text-brand-strong">{initials(m.full_name)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{m.full_name}</span>
                <span className="block truncate text-sm text-muted-foreground">
                  {[m.id_number, m.section, m.year_level].filter(Boolean).join(" · ")}
                </span>
              </span>
              {!m.active && <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-bold text-muted-foreground">Inactive</span>}
              <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
        {shown.length === 0 && (
          <li className="px-4 py-8 text-center text-sm text-muted-foreground">
            {members.length ? "No one matches. Try another name or section." : "No members yet. Add one above or import a CSV."}
          </li>
        )}
      </ul>
    </div>
  );
}
