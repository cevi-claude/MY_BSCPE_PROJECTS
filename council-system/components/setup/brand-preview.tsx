"use client";

import { brandPalette } from "@/lib/brand";

// Live preview of how the app will look with this colour and these logos: the same maths the app uses
// (lib/brand.ts), so what the admin sees here is what members see.
export function BrandPreview({ color, logos, shortName }: { color: string; logos: string[]; shortName: string }) {
  const p = brandPalette(color);
  return (
    <div className="grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]" aria-label="Preview">
      <div className="rounded-2xl p-3" style={{ background: p.brand, color: p.ink }}>
        <div className="flex items-center gap-2">
          {logos.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element -- local preview of a picked or saved logo
            <img key={src} src={src} alt="" className="size-8 rounded-full bg-white object-contain" />
          ))}
          <span className="truncate text-sm font-bold">{shortName || "Your council"}</span>
        </div>
        <div className="mt-3 grid gap-1 text-xs">
          <span className="rounded-lg px-2 py-1.5 font-semibold" style={{ background: "color-mix(in srgb, currentColor 15%, transparent)" }}>Home</span>
          <span className="px-2 py-1 opacity-90">Finance</span>
          <span className="px-2 py-1 opacity-90">Events</span>
        </div>
      </div>
      <div className="grid content-start gap-2 rounded-2xl bg-surface p-3 scheme-light">
        <div className="rounded-2xl p-4" style={{ background: `linear-gradient(135deg, ${p.brand}, ${p.deep})`, color: p.ink }}>
          <p className="text-xs opacity-85">Cash on hand</p>
          <p className="text-2xl font-extrabold tabular-nums">₱12,450.00</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-xl px-3 py-2 text-xs font-bold" style={{ background: p.brand, color: p.ink }}>Record payment</span>
          <span className="rounded-xl px-3 py-2 text-xs font-bold" style={{ background: p.soft, color: p.strong }}>Charge</span>
          <span className="text-xs font-semibold" style={{ color: p.strong }}>See all</span>
        </div>
      </div>
      <p className="text-xs text-muted-foreground sm:col-span-2">
        Text on your colour and links in your colour are adjusted automatically so they stay readable, whatever colour you pick.
      </p>
    </div>
  );
}
