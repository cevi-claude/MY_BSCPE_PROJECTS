import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { brandPalette, brandVars } from "@/lib/brand";
import { formatDate, formatPeso, toCents, TYPE_LABEL } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { Letterhead } from "@/components/reports/letterhead";
import { ReceiptActions } from "@/components/finance/receipt-actions";

export const metadata: Metadata = { title: "Receipt", robots: { index: false } };
export const instant = false;

type Receipt = {
  code: string;
  receipt_no: string | null;
  paid_at: string;
  type: "payment" | "contribution";
  org: { name: string; short_name: string; school_name: string; address: string | null; primary_logo_path: string | null; secondary_logo_path: string | null; brand_color: string };
  member: { full_name: string; id_number: string } | null;
  received_by: string | null;
  lines: { label: string | null; type: string; amount: string }[];
  total: string;
};

const time = (iso: string) =>
  new Intl.DateTimeFormat("en-PH", { timeStyle: "short", timeZone: "Asia/Manila" }).format(new Date(iso));

// Public e-receipt (no sign-in): get_receipt returns only the receipt behind this unguessable code.
export default async function ReceiptPage({ params }: PageProps<"/r/[code]">) {
  const { code } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_receipt", { p_code: code });
  const r = data as Receipt | null;
  if (!r) notFound();

  const facts: [string, React.ReactNode][] = [
    ["Date", `${formatDate(r.paid_at)} · ${time(r.paid_at)}`],
    ["Received from", r.member ? <>{r.member.full_name} <span className="font-mono text-neutral-500">{r.member.id_number}</span></> : "—"],
    ["Received by", r.received_by ?? "—"],
  ];

  return (
    <main data-brand style={brandVars(brandPalette(r.org.brand_color)) as CSSProperties} className="flex min-h-full flex-1 flex-col items-center gap-4 bg-background px-4 py-8 print:bg-white print:p-0">
      <article className="scheme-light w-full max-w-[440px] bg-white px-6 pt-6 pb-10 text-neutral-900 shadow-hero [mask:conic-gradient(from_-45deg_at_bottom,#0000,#000_1deg_89deg,#0000_90deg)_50%/16px_100%] print:shadow-none">
        <Letterhead org={r.org} title={r.type === "payment" ? "Official Receipt" : "Acknowledgement Receipt"} stamp={false} />

        <div className="flex items-start justify-between gap-3">
          <p className="font-mono text-[13px] font-semibold text-neutral-500">{r.receipt_no ? `No. ${r.receipt_no}` : "No OR number"}</p>
          <span className="rounded-full bg-paid-soft px-2.5 py-1 text-xs font-bold text-paid">Paid</span>
        </div>
        <p className="mt-1 text-[42px] leading-tight font-extrabold tracking-[-0.03em] tabular-nums">{formatPeso(toCents(r.total))}</p>

        <dl className="mt-4 grid gap-2 text-sm">
          {facts.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt className="text-neutral-500">{k}</dt>
              <dd className="text-right font-semibold">{v}</dd>
            </div>
          ))}
        </dl>

        <ul className="mt-5 grid gap-2 border-t border-dashed border-neutral-300 pt-4 text-sm">
          {r.lines.map((l, i) => (
            <li key={i} className="flex justify-between gap-4">
              <span>{l.label || TYPE_LABEL[l.type] || "Contribution"}</span>
              <span className="tabular-nums">{formatPeso(toCents(l.amount))}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex justify-between border-y-[3px] border-double border-neutral-800 py-2 text-[15px] font-extrabold">
          <span>Total</span>
          <span className="tabular-nums">{formatPeso(toCents(r.total))}</span>
        </p>

        <p className="mt-5 text-center text-[11px] text-neutral-500">
          Verification code <span className="font-mono font-semibold text-neutral-700">{r.code}</span>
          <br />
          Issued through the {r.org.short_name} Council System.
        </p>
      </article>
      <ReceiptActions title={`${r.org.short_name} receipt${r.receipt_no ? ` No. ${r.receipt_no}` : ""}`} />
    </main>
  );
}
