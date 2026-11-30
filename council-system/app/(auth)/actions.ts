"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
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
  redirect("/setup");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
