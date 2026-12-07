"use client";

import { useTransition } from "react";
import type { ActionState } from "@/lib/form";
import { Trash2 } from "lucide-react";

// Confirms, runs a bound server action, and alerts its error. For admin-only deletes of money records.
export function DeleteButton({ action, confirmText }: { action: () => Promise<ActionState>; confirmText: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      aria-label="Delete"
      title="Delete"
      className="ml-1 grid size-10 flex-none place-items-center rounded-xl text-muted-foreground hover:bg-owed-soft hover:text-owed disabled:opacity-50"
      disabled={pending}
      onClick={() => {
        if (!confirm(confirmText)) return;
        startTransition(async () => {
          const res = await action();
          if (res?.error) alert(res.error);
        });
      }}
    >
      <Trash2 className={`size-4 ${pending ? "animate-pulse" : ""}`} aria-hidden />
    </button>
  );
}
