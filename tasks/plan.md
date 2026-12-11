# Implementation Plan: WellRead V1

Source spec: [SPEC.md](../SPEC.md)
Task list: [tasks/todo.md](todo.md)

## Overview

WellRead V1 is built as an Angular SPA (Material UI) on Supabase (Postgres, Auth, RLS), deployed to GitHub Pages. The work is sliced vertically. First a deployed, signed-in empty shell, which proves the riskiest piece (magic-link auth on a GitHub Pages SPA) before any features. Then books, then the daily entry loop, then history, edit and export. PWA, the e2e test and full CI come last.

## Architecture Decisions

- **The schema grows per slice.** Each feature task adds its own migration (books, then prompts, then entries and answers) with that slice's RLS and pgTAP tests. The schema isn't written all at once.
- **Repositories are the only Supabase boundary.** `src/app/data/*.repository.ts` map snake_case to camelCase models and throw `RepositoryError`. Components and the pure logic never import supabase-js. A future Express backend means swapping the repository internals only.
- **Prompt picking is pure TypeScript.** The bank is small (about 41 rows), so it's loaded once per session and picked client-side by a pure `PromptPicker` (summary first, random bank prompt, swap that never repeats and skips prompts already shown). This keeps it fully unit-testable with no randomness on the server. Randomness is injected so tests can pin it.
- **Atomic create through RPC.** `create_entry(book_id, entry_date, progress, answers jsonb)` is a `security invoker` SQL function, so RLS still applies. It inserts the entry and answers in one transaction and raises on the unique `(user_id, book_id, entry_date)` constraint. Updates are plain table updates (progress, answer bodies).
- **The local date comes from the client.** `core/local-date.ts` returns `YYYY-MM-DD` in the browser's timezone and is passed explicitly everywhere.
- **The seed is generated from docs.** `scripts/gen-seed.mjs` parses `docs/prompt-bank.md` and writes `supabase/seed.sql` plus a prompts migration for cloud. The markdown stays the source of truth. Bank prompts are inserted by migration, since `db push` doesn't run seed.sql.
- **Auth uses the PKCE magic-link flow.** The redirect goes to `<base>/auth/callback`. GitHub Pages deep links work by copying `index.html` to `404.html` at build time.
- **Environment files are committed.** `environment.ts` (local) and `environment.prod.ts` (cloud) hold only the Supabase URL and publishable key, which are public by design.
- **State is signals in feature components.** There's no store library: services expose signals, and components are OnPush.

## Dependency Graph

```
T1 scaffold ─┬─ T2 supabase local + CI(basic)
             └─ T3 auth core ── T4 login UI/shell ── T5 deploy to Pages   ◄ checkpoint 1
T2,T3 ── T6 books schema+repo ── T7 books UI
T2 ── T8 prompts schema+seed+picker
T6,T8 ── T9 entries schema/RPC ── T10 entries repo
T7,T8,T10 ── T11 Today composer ── T12 Today multi-book list            ◄ checkpoint 2
T10 ── T13 entry detail/edit ── T14 history       (T13/T14 ∥ T15)
T10 ── T15 export
T4 ── T16 PWA
T12,T14 ── T17 e2e ── T18 full CI                                      ◄ checkpoint 3 / done
```

## Task List

### Phase 1: Foundation (deployed, signed-in empty shell)
- [ ] T1: Scaffold Angular app (Node 24, Material, lint, format, Vitest)
- [ ] T2: Supabase local stack and basic CI
- [ ] T3: Supabase client and AuthService
- [ ] T4: Login page, auth callback, guard and app shell
- [ ] T5: Deploy to GitHub Pages against Supabase Cloud

### Checkpoint 1: Foundation
- [ ] Sign in by magic link works locally (Mailpit) and at `https://tesomas.github.io/WellRead/`, and the session survives a reload
- [ ] Deep link `/WellRead/today` loads directly on Pages
- [ ] `npm run lint && npm test && npm run test:db && npm run build` all green; CI green

### Phase 2: Core loop
- [ ] T6: Books schema, RLS and BooksRepository
- [ ] T7: Books page (list, add, edit, status, delete)
- [ ] T8: Prompt bank (migration, generated seed, PromptsRepository, PromptPicker)
- [ ] T9: Entries and answers schema, RLS, `create_entry` RPC
- [ ] T10: EntriesRepository
- [ ] T11: Today composer (single entry: summary, bank prompt, swap, save)
- [ ] T12: Today list of today's entries and "Add entry for another book"

### Checkpoint 2: Core loop
- [ ] Spec success criteria 2, 3, 3a and 4 hold, checked by hand on laptop and phone against cloud
- [ ] All tests green; migrations pushed to cloud (ask first)

### Phase 3: History, edit, export
- [ ] T13: Entry detail page (view, edit, delete)
- [ ] T14: History page (newest first, filter by book)
- [ ] T15: Export (JSON and Markdown)

### Checkpoint 3: Features complete
- [ ] Spec success criteria 5, 6 and 7 hold

### Phase 4: Polish and hardening
- [ ] T16: PWA (install, app-shell caching)
- [ ] T17: Playwright e2e happy path
- [ ] T18: Full CI (adds db tests against the local stack, plus e2e)

### Checkpoint: Complete
- [ ] All 9 spec success criteria verified
- [ ] Review with the user before calling V1 done

## Parallelization

- T6 and T8 are independent after T2 and T3.
- T13, T14 and T15 are independent after T10.
- T16 can run any time after T5.
- Migrations (T6, T8, T9) must land sequentially, since timestamps are ordered.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Magic-link redirect fails on GitHub Pages (base path, SPA 404s, PKCE code exchange) | High | Done in Phase 1 (T4, T5) before any features. Dedicated `/auth/callback` route, `404.html` fallback, and redirect URLs set in Supabase. |
| RLS mistake leaks or blocks data | High | pgTAP tests with two users in every schema task. `create_entry` is `security invoker`. RLS is enabled in the same migration that creates each table. |
| Node 20 to 24 upgrade, or Supabase CLI and Docker trouble locally | Med | T1 and T2 verify the toolchain first. `.nvmrc` is pinned, and the CLI is a dev dependency (`npx supabase`). |
| Off-by-one dates from timezones | Med | A single `local-date.ts` helper, unit tested across timezones (TZ env in Vitest), and the date always passed from the client. |
| Angular Material and Vitest friction (harness or DOM setup) | Low | Settled in T1 with one component test using a Material harness. |
| Seed and cloud drift (`db push` skips seed.sql) | Med | Bank prompts ship as a migration generated from `docs/prompt-bank.md`, so cloud and local match. |

## Open Questions

- **Git workflow:** commit directly to `main`, or work on a feature branch per phase and open PRs? The first commit would include `SPEC.md`, `docs/` and `tasks/`.
- **Cloud project:** the URL and publishable key are recorded in T3. Redirect URLs must be configured as described in SPEC.md → Supabase Cloud Setup before T5.
