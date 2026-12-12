"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { payCharges } from "@/app/(app)/finance/actions";
import { FormStatus } from "@/components/ui/form-status";
import { formatPeso } from "@/lib/format";
import { todayManila } from "@/lib/form";

export type Charge = { id: string; label: string; cents: number };
type Member = { id: string; name: string; meta: string };

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

// Record a member's payment in a sheet (phone) or dialog (desktop). The button names the amount and
// the OR, so it is the confirm: "Confirm ₱450.00 · OR 0188" → Working… → Recorded ✓ → closes.
// Untick charges to leave them unpaid; lower the amount for a partial payment (oldest charge first).
export function RecordPayment({ member, charges, nextOr, label, className }: {
  member: Member;
  charges: Charge[];
  nextOr: string;
  label: string;
  className: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [round, setRound] = useState(0); // a fresh form each time it opens
  return (
    <>
      <button type="button" className={className} onClick={() => ref.current?.showModal()}>
        {label}
      </button>
      <dialog ref={ref} aria-label={`Record payment from ${member.name}`} className="sheet" onClose={() => setRound((r) => r + 1)}>
        <PaymentForm key={round} member={member} charges={charges} nextOr={nextOr} close={() => ref.current?.close()} />
      </dialog>
    </>
  );
}

function PaymentForm({ member, charges, nextOr, close }: { member: Member; charges: Charge[]; nextOr: string; close: () => void }) {
  const [state, action, pending] = useActionState(payCharges, null);
  const [picked, setPicked] = useState(() => new Set(charges.map((c) => c.id)));
  const owed = charges.filter((c) => picked.has(c.id)).reduce((s, c) => s + c.cents, 0);
  const [amount, setAmount] = useState((owed / 100).toFixed(2));
  const [or, setOr] = useState(nextOr);
  const p = useId();
  const cents = Math.round(Number(amount) * 100) || 0;
  const done = !!state?.ok;

  useEffect(() => {
    if (!done) return;
    const t = setTimeout(close, 1300);
    return () => clearTimeout(t);
  }, [done, close]);

  const toggle = (id: string) => {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
    setAmount((charges.filter((c) => next.has(c.id)).reduce((s, c) => s + c.cents, 0) / 100).toFixed(2));
  };

  return (
    <form action={action} className="grid gap-3.5">
      <input type="hidden" name="member_id" value={member.id} />
      <span aria-hidden className="mx-auto -mb-1.5 block h-[5px] w-10 rounded-full bg-input md:hidden" />
      <div className="flex items-center gap-3">
        <span aria-hidden className="grid size-[46px] flex-none place-items-center rounded-full bg-brand-soft font-bold text-brand-strong">{initials(member.name)}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-bold">{member.name}</p>
          {member.meta && <p className="truncate text-[13px] text-muted-foreground">{member.meta}</p>}
        </div>
        {done ? (
          <span aria-hidden className="pop grid size-10 flex-none place-items-center rounded-full bg-paid text-paid-soft">
            <Check className="size-5" strokeWidth={3} />
          </span>
        ) : (
          <button type="button" onClick={close} aria-label="Close" className="-mr-2 grid size-11 flex-none place-items-center rounded-full hover:bg-muted">
            <X className="size-5" aria-hidden />
          </button>
        )}
      </div>

      <label className="block rounded-tile bg-muted px-4 py-3.5">
        <span className="block text-[13px] text-muted-foreground">Amount received</span>
        <span className="flex items-baseline text-[38px] leading-tight font-extrabold tracking-[-0.03em] tabular-nums">
          ₱
          <input
            name="amount"
            inputMode="decimal"
            pattern="\d+(\.\d{1,2})?"
            aria-label="Amount received"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full min-w-0 bg-transparent outline-none"
          />
        </span>
      </label>

      {charges.length > 0 && (
        <fieldset className="grid gap-px overflow-hidden rounded-tile border">
          <legend className="sr-only">Charges this pays</legend>
          {charges.map((c) => (
            <label key={c.id} className="flex min-h-11 items-center gap-3 bg-card px-3.5 py-2 text-sm not-last:border-b">
              <input type="checkbox" name="obligation_id" value={c.id} checked={picked.has(c.id)} onChange={() => toggle(c.id)} className="size-5 flex-none accent-primary" />
              <span className="min-w-0 flex-1">{c.label}</span>
              <span className="font-semibold tabular-nums">{formatPeso(c.cents)}</span>
            </label>
          ))}
        </fieldset>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <div className="grid gap-1.5">
          <label htmlFor={`${p}or`} className="text-[13px] font-semibold text-ink-2">OR number</label>
          <input
            id={`${p}or`}
            name="receipt_no"
            maxLength={40}
            value={or}
            onChange={(e) => setOr(e.target.value)}
            placeholder="Optional"
            className="h-[46px] min-w-0 rounded-lg border border-input bg-field px-3.5 font-mono text-base font-semibold"
          />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor={`${p}on`} className="text-[13px] font-semibold text-ink-2">Paid date</label>
          <input
            id={`${p}on`}
            name="paid_on"
            type="date"
            defaultValue={todayManila()}
            max={todayManila()}
            className="h-[46px] min-w-0 rounded-lg border border-input bg-field px-3 text-base"
          />
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        {!picked.size
          ? "Tick at least one charge."
          : cents < owed
            ? `Partial payment: ${formatPeso(owed - cents)} stays unpaid.`
            : `Settles ${picked.size === 1 ? "this charge" : `all ${picked.size} charges`}.`}
      </p>

      <button
        type="submit"
        disabled={pending || done || !picked.size || cents <= 0 || cents > owed}
        className={`h-[54px] rounded-2xl text-base font-bold transition-colors ${done ? "bg-paid text-paid-soft" : "bg-primary text-primary-foreground disabled:opacity-60"}`}
      >
        {done ? "Recorded" : pending ? "Working…" : `Confirm ${formatPeso(cents)}${or.trim() ? ` · OR ${or.trim()}` : ""}`}
      </button>
      {state?.error && <FormStatus state={state} />}
    </form>
  );
}
