"use client";

import { useState, useTransition } from "react";
import type { ActionState } from "@/lib/form";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";

// Runs a bound server action and shows its result in place. With confirmText it asks first, in
// place (the text should name who, how much and the OR): Cancel or confirm → "Working…" → result.
export function ActionButton({
  action,
  confirmText,
  children,
  variant = "default",
  icon,
}: {
  action: () => Promise<ActionState>;
  confirmText?: string;
  children: React.ReactNode;
  variant?: "default" | "outline" | "destructive" | "ghost";
  icon?: React.ReactNode; // icon-only trigger (children becomes its label), e.g. a trash can on a row
}) {
  const [state, setState] = useState<ActionState>(null);
  const [asking, setAsking] = useState(false);
  const [pending, startTransition] = useTransition();
  const run = () => {
    setAsking(false);
    startTransition(async () => setState(await action()));
  };

  if (asking)
    return (
      <div
        role="group"
        aria-label="Confirm"
        onKeyDown={(e) => e.key === "Escape" && setAsking(false)}
        className="grid w-full basis-full gap-2.5 rounded-tile bg-muted p-3 sm:max-w-md"
      >
        <p className="text-sm">{confirmText}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => setAsking(false)}>Cancel</Button>
          <Button type="button" variant={variant === "destructive" ? "destructive" : "default"} onClick={run} autoFocus>
            {children}
          </Button>
        </div>
      </div>
    );

  const start = () => {
    setState(null);
    if (confirmText) setAsking(true);
    else run();
  };
  if (icon)
    return (
      <>
        <button
          type="button"
          aria-label={String(children)}
          title={String(children)}
          disabled={pending}
          onClick={start}
          className={`grid size-10 flex-none place-items-center rounded-full text-muted-foreground hover:bg-owed-soft hover:text-owed disabled:opacity-50 ${pending ? "animate-pulse" : ""}`}
        >
          {icon}
        </button>
        {state?.error && <FormStatus state={state} />}
      </>
    );

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        type="button"
        variant={variant}
        disabled={pending}
        onClick={start}
      >
        {pending ? "Working…" : children}
      </Button>
      <FormStatus state={state} />
    </div>
  );
}
