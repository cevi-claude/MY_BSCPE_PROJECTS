# Council System

Student council management: finances, events and attendance, fines, resolutions, announcements. See `docs/SPEC.md`.

## Local setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the Project URL and publishable (anon) key from Supabase → Project Settings → API Keys.
3. In the Supabase SQL Editor, run each file in `supabase/migrations/` in name order, one per query tab.
4. Run `supabase/tests/rls_test.sql` in the SQL Editor. It rolls back everything and must end with the notice `RLS OK`.
5. `npm run dev` and open http://localhost:3000.

`npm test` runs the unit tests in `lib/`.

The app never uses the Supabase service role key. Every query runs as the signed-in user, so Row Level Security always applies. Don't add that key to `.env.local` or Vercel.

## Deploy (Vercel + Supabase)

1. **Vercel:** Add New → Project → import the GitHub repo. Set **Root Directory** to `council-system`. Framework preset: Next.js.
2. **Environment variables** (Production and Preview): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Nothing else.
3. Deploy. `vercel.json` pins functions to `hnd1` (Tokyo), the same region as the Supabase project (`ap-northeast-1`). If the database moves, change this to match.
4. **Supabase → Authentication → URL Configuration:**
   - Site URL: your Vercel URL, e.g. `https://council-system.vercel.app`
   - Redirect URLs: add `https://council-system.vercel.app/**` and keep `http://localhost:3000/**` for development.
5. **Supabase → Authentication → Emails → Confirm signup:** in the template, change the link to
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`
   so confirmation links work from any browser or phone.
6. Supabase's built-in email sender is rate-limited (a few emails per hour). Before inviting the whole council, set up custom SMTP under Authentication → Emails → SMTP Settings (Gmail with an app password, Brevo, or Resend all work).
