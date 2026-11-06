<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project tracking

`docs/IMPLEMENTATION_TRACKER.md` is the source of truth for task and requirement progress.

- At the start of each implementation turn, read the tracker, set the active task to `In progress`, and update `Current focus` and `Last updated`.
- Update task status, acceptance checks, verification evidence, `Current focus`, and `Last updated` after each meaningful milestone and before ending a turn or handing work off.
- Mark a task `Done` only after its acceptance criteria and verification are complete. Keep unfinished work `In progress`; use `Blocked` and record the blocker when work cannot continue.
- Keep requirement IDs linked to the task being changed. Record decisions that alter requirement meaning or scope in `docs/PROJECT_DECISIONS.md` and update affected tracker rows.
- Keep one task `In progress` at a time unless the user explicitly asks for parallel work.

## Source of truth

Read `docs/REQUIREMENTS.md` before any task. Use `docs/prototype/design.html` and `docs/SCREEN_GUIDE.md` only as the visual and behavior reference. If something is unclear or missing in the requirements, ask instead of guessing.

## Stack and rules

- Next.js (App Router, TypeScript), Supabase (Auth, Postgres, Storage), shadcn/ui, Tailwind.
- Do not add an ORM. Use `supabase-js` with generated types.
- Permissions are enforced by Supabase RLS, never only in the UI.
- The service role key is used only in server-side admin code, after verifying the caller is an admin. Never expose it to the browser.
- All schema changes go in `supabase/migrations/` as SQL files.
- Reads in Server Components, writes in Server Actions. No separate API server.
- Multi-step writes (teacher approval, class save with teachers) are single Postgres functions.
- Use shadcn/ui components and match the prototype's layout.
- Do not add features, libraries, or abstractions that are not in the requirements.

## Definition of done

- TypeScript builds and lint passes.
- Works on a phone-sized screen.
- RLS verified as each affected role, including a role that must be blocked.
- Loading, empty, and error states handled.
