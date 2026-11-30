import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Default Supabase email link lands here with ?code= after Supabase has already confirmed the email.
// The PKCE exchange only works in the browser that signed up; anywhere else (e.g. a phone's mail app)
// the account is still confirmed, so send them to sign in with a clear message instead of a blank login.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/dashboard", request.url));
    return NextResponse.redirect(new URL("/login?notice=confirmed", request.url));
  }
  // Supabase sends ?error=... when the link is expired or already used.
  const notice = params.get("error") ? "link-expired" : "confirmed";
  return NextResponse.redirect(new URL(`/login?notice=${notice}`, request.url));
}
