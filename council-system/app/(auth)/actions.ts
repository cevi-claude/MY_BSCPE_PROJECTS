"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { refreshAll } from "@/lib/fresh";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; notice?: string } | null;

const field = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: field(fd, "email"),
    password: String(fd.get("password") ?? ""),
  });
  if (error) return { error: error.message };
  refreshAll();
  redirect("/dashboard");
}

export async function signUp(_: FormState, fd: FormData): Promise<FormState> {
  const fullName = field(fd, "full_name");
  const password = String(fd.get("password") ?? "");
  if (!fullName) return { error: "Enter your full name." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };

  const origin = (await headers()).get("origin");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: field(fd, "email"),
    password,
    options: { data: { full_name: fullName }, emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error) return { error: error.message };
  // No session = Supabase "Confirm email" is on.
  if (!data.session) return { notice: "Check your email for the confirmation link, then sign in." };
  refreshAll();
  redirect("/setup");
}

// Same reply whether or not the email has an account, so this can't be used to probe for members.
export async function requestPasswordReset(_: FormState, fd: FormData): Promise<FormState> {
  const email = field(fd, "email");
  if (!email) return { error: "Enter your email." };
  const origin = (await headers()).get("origin");
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });
  // Rate limiting is the one error worth surfacing: the person should wait, not retry.
  if (error?.status === 429) return { error: "Too many emails sent recently. Try again in an hour." };
  return { notice: "If that email has an account, a reset link is on its way. Open it in this same browser." };
}

// Called from /reset-password, where the recovery link has already signed the user in.
export async function updatePassword(_: FormState, fd: FormData): Promise<FormState> {
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (password !== String(fd.get("confirm") ?? "")) return { error: "The passwords don't match." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  refreshAll();
  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  refreshAll();
  redirect("/login");
}
