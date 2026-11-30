# Council System

Student council management: finances, events and attendance, fines, resolutions, announcements. See `docs/SPEC.md`.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the keys from Supabase → Project Settings → API.
3. In the Supabase SQL editor, run `supabase/migrations/20261130000000_init.sql`.
4. Optional: run `supabase/tests/rls_test.sql` in the SQL editor. It rolls back and should print `RLS OK`.
5. `npm run dev` and open http://localhost:3000. The page says whether Supabase is connected.
