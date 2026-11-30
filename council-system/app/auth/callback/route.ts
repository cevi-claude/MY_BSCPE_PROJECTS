import { NextResponse, type NextRequest } from "next/server";
import { safePath } from "@/lib/safe-path";
import { createClient } from "@/lib/supabase/server";

// Default Supabase email links (signup confirmation, password recovery) land here with ?code=.
// Supabase has already verified the email/recovery by now. The PKCE exchange only works in the browser
// that started the flow; anywhere else, send them to sign in with a clear message.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safePath(params.get("next"));
  const failNotice = next === "/reset-password" ? "reset-failed" : params.get("error") ? "link-expired" : "confirmed";

  const code = params.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, request.url));
  }
  return NextResponse.redirect(new URL(`/login?notice=${failNotice}`, request.url));
}
