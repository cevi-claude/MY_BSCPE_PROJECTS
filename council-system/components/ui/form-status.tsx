import type { ActionState } from "@/lib/form";

export function FormStatus({ state, className = "" }: { state: ActionState; className?: string }) {
  if (state?.error) return <p role="alert" className={`text-sm text-destructive ${className}`}>{state.error}</p>;
  if (state?.ok) return <p role="status" className={`text-sm font-semibold text-paid ${className}`}>{state.ok}</p>;
  return null;
}
