"use client";

import Link from "next/link";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import type { MemberFields } from "./member-form";

const norm = (s: string | null) => (s ?? "").toLowerCase();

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
      <div className="flex flex-wrap gap-2">
        <Input
          type="search"
          placeholder="Search name or ID number"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="max-w-xs"
          aria-label="Search members"
        />
        <select
          value={section}
          onChange={(e) => setSection(e.target.value)}
          aria-label="Filter by section"
          className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
        >
          <option value="">All sections</option>
          {sections.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <p className="self-center text-sm text-muted-foreground">
          {shown.length} of {members.length}
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left">
            <tr>
              <th className="px-3 py-2 font-medium">ID number</th>
              <th className="px-3 py-2 font-medium">Name</th>
              <th className="px-3 py-2 font-medium">Section</th>
              <th className="px-3 py-2 font-medium">Year</th>
              <th className="px-3 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((m) => (
              <tr key={m.id} className="border-t hover:bg-muted/50">
                <td className="px-3 py-2 font-mono">{m.id_number}</td>
                <td className="px-3 py-2">
                  <Link href={`/members/${m.id}`} className="underline-offset-4 hover:underline">
                    {m.full_name}
                  </Link>
                </td>
                <td className="px-3 py-2">{m.section}</td>
                <td className="px-3 py-2">{m.year_level}</td>
                <td className="px-3 py-2">{m.active ? "Active" : <span className="text-muted-foreground">Inactive</span>}</td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-muted-foreground">
                  {members.length ? "No matches." : "No members yet. Add one or import a CSV."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
