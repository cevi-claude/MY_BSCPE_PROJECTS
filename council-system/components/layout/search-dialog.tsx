"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { CornerDownLeft, Search } from "lucide-react";
import type { Role } from "@/lib/auth";
import { search, type Hit } from "@/app/(app)/search/actions";
import { NAV_GROUPS, canSee } from "./nav-items";

type Item = Hit | { group: "Pages"; title: string; sub: string; href: string };

// Ctrl K / ⌘K search: one native <dialog>, opened from the top bar or the keyboard. Pages are matched here;
// members, events, resolutions and announcements come from the server, 200 ms after typing stops.
export function SearchDialog({ role, open, setOpen }: { role: Role; open: boolean; setOpen: (o: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const id = useId();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [setOpen]);

  useEffect(() => {
    const d = ref.current;
    if (open && !d?.open) d?.showModal();
    if (!open && d?.open) d.close();
  }, [open]);

  // Latest query wins: an older, slower answer is ignored.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    let live = true;
    const t = setTimeout(async () => {
      setBusy(true);
      const found = await search(term).catch(() => []);
      if (live) {
        setHits(found);
        setBusy(false);
      }
    }, 200);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);

  const term = q.trim().toLowerCase();
  const pages: Item[] = NAV_GROUPS.flatMap((g) => g.items)
    .filter((i) => canSee(i, role) && (!term || i.label.toLowerCase().includes(term)))
    .map((i) => ({ group: "Pages", title: i.label, sub: "Page", href: i.href }));
  const items: Item[] = [...(term.length >= 2 ? hits : []), ...pages];
  const groups = [...new Set(items.map((i) => i.group))];
  const at = Math.min(active, Math.max(items.length - 1, 0));

  const go = (item?: Item) => {
    if (!item) return;
    setOpen(false);
    router.push(item.href);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = items.length;
      if (n) setActive((at + (e.key === "ArrowDown" ? 1 : n - 1)) % n);
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(items[at]);
    }
  };
  const close = () => {
    setOpen(false);
    setQ("");
    setHits([]);
    setActive(0);
  };

  const what = role === "member" ? "resolutions, announcements or pages" : "members, events, resolutions or pages";
  return (
    <dialog
      ref={ref}
      onClose={close}
      onClick={(e) => e.target === ref.current && setOpen(false)}
      aria-label="Search"
      className="mx-auto mt-[10vh] w-[min(560px,calc(100%-24px))] overflow-hidden rounded-hero bg-card p-0 text-foreground shadow-hero backdrop:bg-black/40 backdrop:backdrop-blur-[2px]"
    >
      <div className="flex items-center gap-3 border-b px-4">
        <Search className="size-5 flex-none text-muted-foreground" aria-hidden />
        <input
          autoFocus
          role="combobox"
          aria-expanded={items.length > 0}
          aria-controls={`${id}-list`}
          aria-activedescendant={items.length ? `${id}-${at}` : undefined}
          aria-label="Search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
            if (e.target.value.trim().length < 2) setHits([]);
          }}
          onKeyDown={onKey}
          placeholder={`Search ${what}`}
          className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
        <kbd className="hidden rounded-md border px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground sm:block">Esc</kbd>
      </div>
      <div id={`${id}-list`} role="listbox" aria-label="Results" className="max-h-[min(60vh,480px)] overflow-y-auto p-2">
        {groups.map((g) => (
          <div key={g} role="group" aria-label={g} className="pb-1">
            <p className="px-3 pt-2 pb-1 text-[11px] font-bold tracking-[.06em] text-faint uppercase">{g}</p>
            {items.map((item, i) =>
              item.group !== g ? null : (
                <div
                  key={`${item.group}-${item.href}-${i}`}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={i === at}
                  onMouseMove={() => setActive(i)}
                  onClick={() => go(item)}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 aria-selected:bg-brand-soft aria-selected:text-brand-strong"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{item.title}</span>
                    {item.group !== "Pages" && <span className="block truncate text-[13px] text-muted-foreground">{item.sub}</span>}
                  </span>
                  {i === at && <CornerDownLeft className="size-4 flex-none opacity-70" aria-hidden />}
                </div>
              ),
            )}
          </div>
        ))}
        {term.length >= 2 && !busy && items.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">Nothing matches &ldquo;{q.trim()}&rdquo;.</p>
        )}
        {busy && hits.length === 0 && <p className="px-3 py-2 text-[13px] text-muted-foreground">Searching…</p>}
      </div>
    </dialog>
  );
}

// Desktop top-bar pill that opens search, with the shortcut for this computer.
export function SearchPill({ onOpen }: { onOpen: () => void }) {
  const [mac, setMac] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- platform is only known in the browser
  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform)), []);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex h-10 w-[320px] max-w-full items-center gap-2.5 rounded-full border border-input bg-card px-4 text-sm text-muted-foreground hover:bg-muted"
    >
      <Search className="size-4 flex-none" aria-hidden />
      <span className="flex-1 text-left">Search</span>
      <kbd className="rounded-md border px-1.5 py-0.5 font-mono text-[11px]">{mac ? "⌘K" : "Ctrl K"}</kbd>
    </button>
  );
}
