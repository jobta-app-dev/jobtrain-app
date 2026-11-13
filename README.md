# JobTrain Reporter

A mobile-first daily attendance and reporting app for vocational workshop placements.

## Project documents

- [Requirements](docs/REQUIREMENTS.md)
- [Screen guide](docs/SCREEN_GUIDE.md)
- [Design prototype](docs/prototype/design.html)
- [Confirmed decisions](docs/PROJECT_DECISIONS.md)
- [Implementation tracker](docs/IMPLEMENTATION_TRACKER.md)

## Local development

Requirements: Node.js 20.9 or newer and npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The hosted development database uses the migrations in `supabase/migrations/`.

## Supabase setup

The Supabase CLI is pinned as a project dev dependency, and its project configuration is in `supabase/`. This project uses a hosted **development** Supabase project for database work; no Docker runtime is required.

1. Select or create a development project in the Supabase Dashboard.
2. Link the repository with `npx supabase login` and `npx supabase link --project-ref <project-ref>`. The CLI may ask for the database password while linking; enter it in the prompt, not in an env file.
3. Put the project's URL and publishable key in `.env.local` using the names in `.env.example`.
4. Turn off email confirmation in the project's Auth settings, as required by the registration flow.

### Development seed accounts

`supabase/seed.sql` creates one major, two classes, one workshop, and one active training period; it is also configured for Supabase local resets. On a fresh hosted project, run the SQL file once in the Supabase SQL Editor. To seed login accounts against the hosted project, add `SUPABASE_SERVICE_ROLE_KEY` and a shared `JOBTRAIN_SEED_PASSWORD` to the ignored `.env.local`, then run:

```bash
npm run seed:dev
```

The seed script creates one admin, two teachers, two students, and two mentors. Existing accounts are skipped without changing their passwords. The service-role key is server-only and must never use a `NEXT_PUBLIC_` variable.

Only the project URL and publishable key belong in the browser environment. Never add a service-role or secret key to a `NEXT_PUBLIC_` variable.

## Verification

Build with `npm run build`, or `npx next build --webpack` when Turbopack is unavailable. Then run `npm run verify:styles` to check that production CSS includes compiled Tailwind styles. Both bundlers use the Tailwind PostCSS integration in `postcss.config.mjs`.

`npm run verify:student` checks report saving, direct attachment uploads, and name-only profile edits without credentials. `npm run verify:teacher` checks queue filters, rejection notes, competing decisions, and bulk approval results without credentials. `npm run verify:rls` uses the seeded accounts and `.env.local` to check the hosted **Job Train App - Dev** access rules. It creates temporary records, uploads test files, and temporarily changes seeded profile states; cleanup restores those states and removes fixtures while retaining audit entries.

Admin verification commands: `npm run verify:admin`, `npm run verify:admin-users`, `npm run verify:admin-logs`, `npm run verify:admin-reviews`, `npm run verify:workshops`, and `npm run verify:training-periods`. The hosted scripts use `.env.local` and are restricted to the development project. Fixture-based scripts restore modified data and retain audit history; run them sequentially.

For production-route checks, start the app, then set `JOBTRAIN_APP_URL` to its origin and run `npm run verify:admin-api`. This creates disposable accounts to check provisioning, recovery, deactivation, and actor-attributed audit entries, then removes those accounts.

T00–T09 product implementation is complete. See T10 in the tracker for outstanding real-device/network and production readiness checks. Public deployment and Git pushes are excluded from the current implementation scope.

`npm run verify:forms` checks interrupted Server Action responses for check-in, Profile, and password reset, plus malformed password input. It uses mocks, changes no account data, and does not replace real-phone/network acceptance.
