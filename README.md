# BLNK store

## Setup
1. `npm install`
2. Supabase SQL editor: run `supabase/schema.sql`, then `supabase/migration_002_variants.sql` (each once, fresh project only).
3. `copy .env.local.example .env.local` and fill every value. The service-role key is under Project Settings → API.
4. `npm run dev` → store at `/`, admin at `/admin` (password only, from `ADMIN_PASSWORD`).

## Admin auth
Login is a single password checked on the server. A successful login sets a signed, httpOnly, 7-day cookie.
All admin reads and writes use the Supabase service-role key on the server, after re-checking that cookie.
Changing `ADMIN_PASSWORD` or `ADMIN_SESSION_SECRET` logs everyone out. The `admin_users` table is no longer used.

## Deploy (Vercel)
Add every variable from `.env.local.example` in Project Settings → Environment Variables, then deploy.
