# IT Asset Management Dashboard

This is a Next.js 16 app for managing IT inventory with Supabase auth, Supabase Postgres, role-based dashboards, request approval flows, checkout/check-in tracking, activity history, and an AI automation assistant.

## Features

- Email/password sign up, sign in, and password reset through Supabase Auth.
- User dashboard for requesting assets, requesting check-ins, and reporting broken or lost items.
- Admin dashboard for fulfilling requests, checking assets in/out, and updating inventory status.
- Manager dashboard for purchase approvals, inventory creation/removal, and user role assignment.
- Activity history for audit-style tracking of inventory actions.
- AI assistant endpoint for role-scoped inventory automation.

## Requirements

- Node.js
- Supabase project
- Google Gemini API key if using the AI assistant

## Environment Variables

Create `.env` with:

```bash
NEXT_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="your-supabase-publishable-key"
GEMINI_API_KEY="your-gemini-api-key"
```

`NEXT_PUBLIC_SUPABASE_ANON_KEY` is also accepted as a fallback for the Supabase public key. Prefer `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for consistency.

## Supabase Setup

Run the schema in `supabase/rewrite_schema_from_scratch.sql` for a clean local/demo database, or apply the migrations in `supabase/migrations` in order for an existing project.

The first manager must be assigned directly in the database by a developer or database admin. There is intentionally no application-side "initial manager" bootstrap logic.

Example:

```sql
update public.users
set role = 'manager'
where user_id = '00000000-0000-0000-0000-000000000000';
```

## Development

Install dependencies:

```bash
npm install
```

Start the dev server:

```bash
npm run dev
```

Open `http://localhost:3000`.

Useful checks:

```bash
npm run lint
npm run build
```

On Windows PowerShell, if `npm` is blocked by execution policy, use `npm.cmd`:

```bash
npm.cmd run lint
npm.cmd run build
```

## Inventory Mutation Transactions

Several inventory workflows update multiple tables together, such as checkout creation, asset status updates, request fulfillment, and history logging. These should be handled as a single database transaction so a partial failure cannot leave an asset checked out without a matching status or request update.

Recommended approach:

- Move multi-step mutations into Postgres functions under `public`, such as `fulfill_asset_request`, `checkout_asset`, `check_in_asset`, and `approve_purchase_request`.
- Put the related `insert`, `update`, and history log operations inside the function body. Postgres functions execute atomically within the calling transaction.
- Keep permission checks in the function by deriving the caller from `auth.uid()` and checking `public.current_app_role()`.
- Have Next.js route handlers call `supabase.rpc(...)` instead of issuing several separate table calls.
- Keep RLS enabled, and grant execute only to authenticated users for the RPC functions that are meant to be called from the app.

That keeps the API handlers thin while making inventory state transitions consistent and auditable.
