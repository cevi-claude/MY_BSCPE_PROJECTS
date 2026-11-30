"use client";

import { useTransition } from "react";
import type { ActionState } from "@/lib/form";
import { Button } from "@/components/ui/button";

// Confirms, runs a bound server action, and alerts its error. For admin-only deletes of money records.
export function DeleteButton({ action, confirmText }: { action: () => Promise<ActionState>; confirmText: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      disabled={pending}
      onClick={() => {
        if (!confirm(confirmText)) return;
        startTransition(async () => {
          const res = await action();
          if (res?.error) alert(res.error);
        });
      }}
    >
      {pending ? "…" : "Delete"}
    </Button>
  );
}
