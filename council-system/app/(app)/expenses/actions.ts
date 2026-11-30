"use server";

import { refresh } from "next/cache";
import { requireRole } from "@/lib/auth";
import { dbError, positiveMoney, text, todayManila, type ActionState } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";

const MAX_RECEIPT_BYTES = 4 * 1024 * 1024;

export async function addExpense(_: ActionState, fd: FormData): Promise<ActionState> {
  const { org } = await requireRole("admin", "officer");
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

  const supabase = await createClient();
  const { data: semester } = await supabase.from("semesters").select("id").eq("is_active", true).maybeSingle();
  if (!semester) return { error: "Set an active semester first." };

  let receiptPath: string | null = null;
  if (file) {
    receiptPath = `${org.id}/${crypto.randomUUID()}.${file.name.split(".").pop()?.toLowerCase() || "jpg"}`;
    const { error } = await supabase.storage.from("receipts").upload(receiptPath, file, { contentType: file.type });
    if (error) return { error: `Receipt upload failed: ${error.message}` };
  }

  const { error } = await supabase
    .from("expenses")
    .insert({ org_id: org.id, semester_id: semester.id, amount, description, date, receipt_path: receiptPath });
  if (error) {
    if (receiptPath) await supabase.storage.from("receipts").remove([receiptPath]);
    return { error: dbError(error) };
  }
  refresh();
  return { ok: "Expense recorded." };
}

export async function deleteExpense(id: string): Promise<ActionState> {
  await requireRole("admin");
  const supabase = await createClient();
  const { data, error } = await supabase.from("expenses").delete().eq("id", id).select("receipt_path").maybeSingle();
  if (error) return { error: dbError(error) };
  if (data?.receipt_path) await supabase.storage.from("receipts").remove([data.receipt_path]);
  refresh();
  return null;
}
