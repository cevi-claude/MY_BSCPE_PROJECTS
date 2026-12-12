import { Trash2 } from "lucide-react";
import type { ActionState } from "@/lib/form";
import { ActionButton } from "@/components/ui/action-button";

// Trash can that asks in place (Cancel / Delete), then runs a bound server action.
export function DeleteButton({ action, confirmText }: { action: () => Promise<ActionState>; confirmText: string }) {
  return (
    <ActionButton action={action} confirmText={confirmText} variant="destructive" icon={<Trash2 className="size-4" aria-hidden />}>
      Delete
    </ActionButton>
  );
}
