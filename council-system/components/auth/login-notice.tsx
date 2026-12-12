"use client";

import { useSearchParams } from "next/navigation";

// Fixed messages keyed by ?notice=. Never echoes URL text, so a crafted link can't put words on the page.
const NOTICES: Record<string, string> = {
  confirmed: "Email confirmed. Sign in to continue.",
  "link-expired": "That link has expired or was already used. Sign in, or sign up again for a new link.",
  "reset-failed": "That reset link didn't work. Open it in the same browser where you asked for it, or request a new one under \"Forgot password?\".",
};

export function LoginNotice() {
  const notice = NOTICES[useSearchParams().get("notice") ?? ""];
  if (!notice) return null;
  return (
    <p role="status" className="w-full max-w-sm rounded-tile bg-brand-soft px-4 py-3 text-sm font-medium text-brand-strong">
      {notice}
    </p>
  );
}
