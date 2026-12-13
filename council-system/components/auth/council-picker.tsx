"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { brandPalette } from "@/lib/brand";
import { SearchField } from "@/components/ui/search-field";

// logo: the council's own (falls back to the school's); school_logo: the school's.
export type Council = {
  id: string; name: string; short_name: string; school_name: string; address: string | null;
  logo: string | null; school_logo: string | null; brand_color: string;
};

// Council badge: its logo on white, or its short name on its own colour.
export function CouncilMark({ c, size = "size-11" }: { c: Council; size?: string }) {
  if (c.logo) {
    // eslint-disable-next-line @next/next/no-img-element -- public logo from storage
    return <img src={c.logo} alt="" className={`${size} flex-none rounded-[13px] bg-white object-contain p-0.5`} />;
  }
  const p = brandPalette(c.brand_color);
  return (
    <span aria-hidden className={`${size} grid flex-none place-items-center overflow-hidden rounded-[13px] font-mono text-[10px] font-semibold`} style={{ background: p.brand, color: p.ink }}>
      {c.short_name.slice(0, 5).toUpperCase()}
    </span>
  );
}

// School line: small round school logo, then its name (and address when given).
export function SchoolLine({ c, address = false }: { c: Council; address?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-muted-foreground">
      {c.school_logo && (
        // eslint-disable-next-line @next/next/no-img-element -- public logo from storage
        <img src={c.school_logo} alt="" className="size-5 flex-none rounded-full bg-white object-contain" />
      )}
      <span className="truncate">
        <span className="font-semibold text-foreground">{c.school_name}</span>
        {address && c.address && ` · ${c.address}`}
      </span>
    </span>
  );
}

export function CouncilPicker({ councils }: { councils: Council[] }) {
  const [q, setQ] = useState("");
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = councils.filter((c) => {
    const text = `${c.name} ${c.short_name} ${c.school_name}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
  // Grouped by school (list_councils already sorts by school, then name).
  const bySchool = new Map<string, Council[]>();
  for (const c of shown) bySchool.set(c.school_name, [...(bySchool.get(c.school_name) ?? []), c]);
  const schools = [...bySchool.values()];

  return (
    <div className="grid w-full max-w-[460px] gap-4">
      <div className="grid gap-1 text-center">
        <h1 className="text-[26px] leading-tight font-extrabold tracking-tight">Choose your council</h1>
        <p className="text-sm text-muted-foreground">Each council keeps its own members, money and records.</p>
      </div>
      {councils.length > 6 && <SearchField value={q} onChange={setQ} placeholder="Search council, department or school" label="Search councils" />}
      {schools.map((list) => (
        <section key={list[0].school_name} aria-label={list[0].school_name} className="grid gap-2">
          <div className="px-1"><SchoolLine c={list[0]} address /></div>
          <ul className="divide-y overflow-hidden rounded-card bg-card shadow-card">
            {list.map((c) => (
              <li key={c.id}>
                <Link href={`/signup?intent=join&council=${c.id}`} className="flex min-h-12 items-center gap-3 px-4 py-3 hover:bg-muted">
                  <CouncilMark c={c} />
                  <span className="grid min-w-0 flex-1">
                    <span className="text-[15px] leading-snug font-bold">{c.name}</span>
                    <span className="font-mono text-xs text-muted-foreground">{c.short_name}</span>
                  </span>
                  <ChevronRight className="size-5 flex-none text-faint" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {shown.length === 0 && (
        <p className="rounded-card bg-card px-4 py-5 text-center text-sm text-muted-foreground shadow-card">
          {councils.length ? "No council by that name yet." : "No councils use the system yet."}
        </p>
      )}
      <p className="text-center text-sm text-muted-foreground">
        Council not listed? It may not be on the system yet.{" "}
        <Link href="/signup?intent=new" className="-my-3 inline-flex min-h-11 items-center font-bold text-brand-strong hover:underline">
          Set one up
        </Link>
      </p>
    </div>
  );
}
