"use client";

import { useState, useTransition } from "react";
import type { ActionState } from "@/lib/form";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/ui/form-status";

// Confirm (if confirmText), run a bound server action, show its result inline.
export function ActionButton({
  action,
  confirmText,
  children,
  variant = "default",
}: {
  action: () => Promise<ActionState>;
  confirmText?: string;
  children: React.ReactNode;
  variant?: "default" | "outline" | "destructive" | "ghost";
}) {
  const [state, setState] = useState<ActionState>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        type="button"
        variant={variant}
        disabled={pending}
        onClick={() => {
          if (confirmText && !confirm(confirmText)) return;
          startTransition(async () => setState(await action()));
        }}
      >
        {pending ? "Working…" : children}
      </Button>
      <FormStatus state={state} />
    </div>
  );
}
