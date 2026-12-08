"use server";

import { refreshAll } from "@/lib/fresh";
import { requireRole } from "@/lib/auth";
import { dbError, optional, positiveMoney, text, todayManila, type ActionState } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";

const MAX_RECEIPT_BYTES = 4 * 1024 * 1024;

export async function addExpense(_: ActionState, fd: FormData): Promise<ActionState> {
  const { org, semester } = await requireRole("admin", "officer");
  const amount = positiveMoney(text(fd, "amount"));
  const description = text(fd, "description");
  const date = text(fd, "date") || todayManila();
  const receipt = fd.get("receipt");
  const file = receipt instanceof File && receipt.size > 0 ? receipt : null;
  if (!amount) return { error: "Enter an amount greater than zero." };
  if (!description) return { error: "Describe the expense." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Pick a valid date." };
  if (file && (!/^(image\/|application\/pdf)/.test(file.type) || file.size > MAX_RECEIPT_BYTES)) {
    return { error: "Receipt must be an image or PDF up to 4MB." };
  }

  if (!semester) return { error: "Set an active semester first." };
  const supabase = await createClient();

  let receiptPath: string | null = null;
  if (file) {
    receiptPath = `${org.id}/${crypto.randomUUID()}.${file.name.split(".").pop()?.toLowerCase() || "jpg"}`;
    const { error } = await supabase.storage.from("receipts").upload(receiptPath, file, { contentType: file.type });
    if (error) return { error: `Receipt upload failed: ${error.message}` };
  }

  const { error } = await supabase
    .from("expenses")
    .insert({ org_id: org.id, semester_id: semester.id, amount, description, date, receipt_path: receiptPath, resolution_id: optional(fd, "resolution_id") });
  if (error) {
    if (receiptPath) await supabase.storage.from("receipts").remove([receiptPath]);
    return { error: dbError(error) };
  }
  refreshAll();
  return { ok: "Expense recorded." };
}

// Auditor certifies (not their own entries); admin un-certifies. Rules live in certify_expense().
export async function certifyExpense(id: string, certify: boolean): Promise<ActionState> {
  await requireRole("admin", "officer");
  const supabase = await createClient();
  const { error } = await supabase.rpc("certify_expense", { p_id: id, p_certify: certify });
  if (error) return { error: dbError(error) };
  refreshAll();
  return { ok: certify ? "Certified." : "Certification removed." };
}

export async function deleteExpense(id: string): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { data, error } = await supabase.from("expenses").delete().eq("id", id).select("receipt_path").maybeSingle();
  if (error) return { error: dbError(error) };
  if (data?.receipt_path) await supabase.storage.from("receipts").remove([data.receipt_path]);
  refreshAll();
  return null;
}
