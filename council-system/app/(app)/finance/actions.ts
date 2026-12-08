"use server";

import { refreshAll } from "@/lib/fresh";
import { requireRole } from "@/lib/auth";
import { dbError, optional, paidOn, positiveMoney, text, type ActionState } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";

const TYPES = ["fine", "due", "collectible"];

// Charge one member, a section, or every active member. target = member id | "all" | "section:<name>".
export async function chargeMembers(_: ActionState, fd: FormData): Promise<ActionState> {
  const { org, semester } = await requireRole("admin", "officer");
  const type = text(fd, "type");
  const amount = positiveMoney(text(fd, "amount"));
  const target = text(fd, "target");
  if (!TYPES.includes(type)) return { error: "Pick a type." };
  if (!amount) return { error: "Enter an amount greater than zero, like 150 or 150.00." };
  if (!target) return { error: "Pick who to charge." };

  const semesterId = semester?.id;
  if (!semesterId) return { error: "Set an active semester first." };
  const supabase = await createClient();

  let query = supabase.from("members").select("id").eq("active", true);
  if (target.startsWith("section:")) query = query.eq("section", target.slice(8));
  else if (target !== "all") query = query.eq("id", target);
  const { data: members, error: mErr } = await query;
  if (mErr) return { error: dbError(mErr) };
  if (!members?.length) return { error: "No active members match." };

  const rows = members.map((m) => ({
    org_id: org.id,
    member_id: m.id,
    semester_id: semesterId,
    type,
    amount,
    description: optional(fd, "description"),
    due_date: optional(fd, "due_date"),
  }));
  const { error } = await supabase.from("obligations").insert(rows);
  if (error) return { error: dbError(error) };
  refreshAll();
  return { ok: `Charged ${rows.length} member${rows.length === 1 ? "" : "s"}.` };
}

// The DB trigger fills member/semester from the obligation and rejects overpayment.
export async function recordPayment(_: ActionState, fd: FormData): Promise<ActionState> {
  const { org } = await requireRole("admin", "officer");
  const amount = positiveMoney(text(fd, "amount"));
  if (!amount) return { error: "Enter an amount greater than zero." };
  const date = paidOn(fd);
  if (date.error) return { error: date.error };
  const receiptNo = optional(fd, "receipt_no");
  if (receiptNo && receiptNo.length > 40) return { error: "OR number is too long." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("payments")
    .insert({ org_id: org.id, obligation_id: text(fd, "obligation_id"), amount, type: "payment", receipt_no: receiptNo, ...(date.at && { paid_at: date.at }) });
  if (error) return { error: dbError(error) };
  refreshAll();
  return { ok: "Paid." };
}

export async function recordContribution(_: ActionState, fd: FormData): Promise<ActionState> {
  const { org, semester } = await requireRole("admin", "officer");
  const amount = positiveMoney(text(fd, "amount"));
  const description = text(fd, "description");
  if (!amount) return { error: "Enter an amount greater than zero." };
  if (!description) return { error: "Say what the contribution is for or who gave it." };
  const date = paidOn(fd);
  if (date.error) return { error: date.error };

  const supabase = await createClient();
  const { error } = await supabase.from("payments").insert({
    org_id: org.id,
    member_id: optional(fd, "member_id"),
    semester_id: semester?.id ?? null,
    amount,
    description,
    type: "contribution",
    ...(date.at && { paid_at: date.at }),
  });
  if (error) return { error: dbError(error) };
  refreshAll();
  return { ok: "Contribution recorded." };
}

export async function deletePayment(id: string): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { error } = await supabase.from("payments").delete().eq("id", id);
  if (error) return { error: dbError(error) };
  refreshAll();
  return null;
}

export async function deleteObligation(id: string): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { error } = await supabase.from("obligations").delete().eq("id", id);
  // 23503: payments reference it (FK restrict).
  if (error) return { error: error.code === "23503" ? "It has payments. Delete those first." : dbError(error) };
  refreshAll();
  return null;
}
