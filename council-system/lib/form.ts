export type ActionState = { error?: string; ok?: string } | null;

export const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
export const optional = (fd: FormData, k: string) => text(fd, k) || null;

// Postgres error code → message an officer can act on.
export function dbError(e: { code?: string; message: string }, unique = "That record already exists.") {
  if (e.code === "23505") return unique;
  if (e.code === "42501") return "You don't have permission to do that.";
  return e.message;
}
