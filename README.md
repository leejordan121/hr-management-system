# HR Management System

Multi-company HR & Company Management platform. Built as Next.js (App Router) +
Supabase (Postgres, Auth, Storage).

## Module 1 — System Overview (done)

Hierarchy: `Super Admin -> Companies -> Company Admin/HR -> Managers -> Employees`.

- `supabase/migrations/0001_module1_system_overview.sql` creates:
  - `companies`, `branches`, `departments` (hierarchical via `parent_department_id`)
  - `profiles` (one row per `auth.users` row — role, company/branch/department, `manager_id`)
  - RLS policies on every table scoping reads/writes to `current_company_id()`,
    with `super_admin` bypassing scoping entirely. This is what gives each
    company isolated data.
  - A trigger that creates a `profiles` row automatically when someone signs up.

## Setup

1. Create a Supabase project at [supabase.com](https://supabase.com).
2. Copy `.env.local.example` to `.env.local` and fill in the URL/keys from
   **Project Settings -> API**.
3. Run the migration against your project:
   - Easiest: paste the contents of `supabase/migrations/0001_module1_system_overview.sql`
     into the Supabase SQL Editor and run it.
   - Or, with the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started)
     linked to your project: `supabase db push`.
4. Create your first user (Supabase Dashboard -> Authentication -> Add user, or
   sign up through `/login` once `npm run dev` is running). This auto-creates a
   `profiles` row with `role = 'employee'` and no company.
5. Promote that user to `super_admin` so you can start creating companies —
   run in the SQL Editor:
   ```sql
   update public.profiles set role = 'super_admin' where email = 'you@example.com';
   ```

## Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). You'll be redirected to
`/login` until signed in; after sign-in you land on a page showing your role
and company scope, read back through RLS.

## Next modules

Module 3 (Company Management) will flesh out the `companies` table with the
full profile fields (logo, tax IDs, currency, fiscal year, etc.) and add CRUD
UI for companies/branches/departments. Module 4+ builds out Employee
Management on top of `profiles`.
