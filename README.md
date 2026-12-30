<<<<<<< HEAD
# MOIN EVENTS — Event Management & Catering Software

Production web application for **MOIN EVENTS** built with **React 19 + Vite + TypeScript + Tailwind CSS v4** and **Supabase** (PostgreSQL, Auth, Row Level Security, Storage, and server-side RPCs/triggers). Fully responsive for **mobile and desktop**.

## 4 Dedicated Role Portals
1. **Owner** — Full control over bookings, stages/catalog, menus/recipes, staff & business login provisioning, approvals (with live Bell notification badge), manager cash advances & spend logs, payments, P&L reports, and settings.
2. **Manager** — Sees customer-selected stages, decor, menus & payment details; allocated managers get full control on their assigned events + one-click WhatsApp payment reminders. Includes personal **My Wallet & Spend** dashboard (salary balance + cash-in-hand spend log). Whole-business P&L reports stay strictly hidden.
3. **Staff** — Dedicated **Staff Portal** showing only their own profile, photo, event allocations, wallet balance, credited earnings, and Vadakam advances. Can edit own details, photo, and password (salary/rates strictly locked by DB trigger).
4. **Presenter** — Dedicated **Client Presentation Lounge** featuring the exclusive **3D Craft My Plate Studio** (with realistic PBR textures & natural per-dish serving animations), menus, stages & decor showcase, guest-scaled quotes, and live event cart (internal costs stay strictly hidden).

## Local Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and set your Supabase credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
3. Run the SQL migrations in order in your **Supabase SQL Editor**:
   - `0001_core_auth_rbac_customers_events.sql` through `0009_dishes_catalog_and_ai_recommendations.sql`
   - `0010_presenter_and_plate_studio.sql`
   - `0011_real_world_procurement_inventory.sql` *(optional historical schema)*
   - `0012_event_allocated_manager.sql`
   - `0013_staff_login_and_auto_complete.sql`
   - `0014_staff_wallet_rls.sql`
   - `0015_self_registration_approval.sql`
   - `0016_auto_confirm_on_approve.sql`
   - `0017_manager_cash_wallet.sql`
   - `0018_auto_link_staff_on_approve.sql`
   - `0019_staff_provisioning_and_self_profile.sql`
   - `0020_fix_presenter_enum_and_signup.sql`
   - `0021_presenter_save_rls.sql`
   - `0022_security_hardening_final.sql` *(CRITICAL: closes `has_permission()` for staff/presenter & completes allocated-manager RLS)*
4. Configure **Supabase Dashboard → Authentication → Sign In / Providers → Email**:
   - **Enable Email provider**: `ON`
   - **Allow new users to sign up**: `ON`
   - **Confirm email**: `OFF` *(new registrations stay pending until approved by the Owner in Settings / Alerts Bell)*
5. Start the dev server:
   ```bash
   npm run dev
   ```

## Deploy to Vercel (Recommended)
1. Push this project to a GitHub repository (make sure `.env.local` stays ignored — `.gitignore` already excludes `*.local`).
2. Import the repo in [Vercel](https://vercel.com/new):
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add **Environment Variables** in Vercel:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Click **Deploy** (`vercel.json` handles SPA deep-link rewrites, security headers, and immutable asset caching automatically).
5. In **Supabase Dashboard → Authentication → URL Configuration**, add your deployed Vercel URL (e.g., `https://moin-events.vercel.app`) to **Site URL** and **Redirect URLs**.

*(Alternatively deploy via Vercel CLI: `npx vercel --prod`.)*

## Scripts
- `npm run dev` — Start development server
- `npm run typecheck` — TypeScript check
- `npm test` — Run unit tests (`vitest`)
- `npm run lint` — Run linter (`oxlint`)
- `npm run build` — Typecheck and build production bundle
- `npm run preview` — Preview production build locally

See [docs/backup-and-recovery.md](docs/backup-and-recovery.md) for backup and disaster recovery procedures.
=======
# EventManager
>>>>>>> f7baf983f62bc09470335d42b078b70320112a87
