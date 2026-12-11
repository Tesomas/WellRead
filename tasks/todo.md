# WellRead V1: Tasks

Plan: [tasks/plan.md](plan.md) · Spec: [SPEC.md](../SPEC.md)

**Definition of done for every task:** `npm run lint` and `npm test` pass (plus `npm run test:db` if SQL changed). There are no new lint suppressions or skipped tests, and `npm run build` succeeds.

---

## Phase 1: Foundation

## Task 1: Scaffold Angular app
**Description:** Install Node 24 via nvm and pin `.nvmrc`. Generate the Angular app in the repo root (standalone, routing, SCSS, strict) with the `wr` prefix. Add Angular Material with a custom theme, angular-eslint and Prettier (`singleQuote`, `printWidth: 100`). Confirm Vitest is the test runner. Add the npm scripts from the spec (`test`, `test:watch`, `lint`, `format`, `build` with `--base-href /WellRead/` and the 404.html copy). Add to `.gitignore`: `.env*`, `supabase/.temp/`.

**Acceptance criteria:**
- [ ] `nvm use` selects Node 24, and `ng version` shows the latest stable Angular
- [ ] The app serves at :4200 with a Material toolbar reading "WellRead"
- [ ] One component test using a Material test harness passes under Vitest

**Verification:**
- [ ] `npm test && npm run lint && npm run build`, and `dist/.../browser/404.html` exists
- [ ] Manual: `npm start` shows the toolbar

**Dependencies:** None
**Files likely touched:** `.nvmrc`, `.gitignore`, `package.json`, `angular.json`, `src/app/app.ts`, `src/styles.scss` (plus generated scaffold files)
**Estimated scope:** M (mostly generated)

## Task 2: Supabase local stack and basic CI
**Description:** Add `supabase` as a dev dependency and run `npx supabase init`. Configure `config.toml` (site_url `http://localhost:4200`, redirect URLs, email confirmations on, magic link). Add `npm run test:db`. Add a placeholder pgTAP test so the pipeline runs. Add `.github/workflows/ci.yml` running lint, unit and build on PRs and on pushes to main.

**Acceptance criteria:**
- [ ] `npx supabase start` brings the stack up, with Mailpit reachable
- [ ] `npm run test:db` runs and passes
- [ ] CI runs lint, unit and build

**Verification:**
- [ ] `npx supabase start && npm run test:db`
- [ ] CI green on the first push

**Dependencies:** T1
**Files likely touched:** `package.json`, `supabase/config.toml`, `supabase/tests/00_smoke.test.sql`, `.github/workflows/ci.yml`
**Estimated scope:** S

## Task 3: Supabase client and AuthService
**Description:** Create the `SUPABASE` injection token and provider (`core/supabase.client.ts`), using the PKCE flow and session persisted in localStorage. Add `environment.ts` (local URL and anon key from `npx supabase status`) and `environment.prod.ts` (cloud: `supabaseUrl: 'https://lnftnwpcebpbnolsgank.supabase.co'`, `supabaseKey: 'sb_publishable_ohb1Sn5f8TBnLRQ770A12A_ltmrA1um'`), both committed, plus `fileReplacements` in `angular.json`. Write `AuthService` with signals `session()` and `user()`, plus `sendMagicLink(email)`, `exchangeCode(url)` and `signOut()`, with `emailRedirectTo` built from the document base URI.

**Acceptance criteria:**
- [ ] AuthService exposes the session as a signal that updates on `onAuthStateChange`
- [ ] The redirect URL is `<base>/auth/callback` both locally and under `/WellRead/`
- [ ] Unit tests cover these with a mocked Supabase client

**Verification:**
- [ ] `npm test`

**Dependencies:** T1, T2
**Files likely touched:** `src/app/core/supabase.client.ts`, `src/app/core/auth.service.ts`, `src/app/core/auth.service.spec.ts`, `src/environments/environment.ts`, `src/environments/environment.prod.ts`, `angular.json`
**Estimated scope:** M

## Task 4: Login page, auth callback, guard and app shell
**Description:** Build the login page: an email field, then a "check your email" state. Add the `/auth/callback` route, which exchanges the code and redirects to `/today`. Add `authGuard` to protect every route except login and callback. Build the shell: a Material toolbar with nav (Today, Books, History, Export) and sign out. Feature routes are placeholders for now.

**Acceptance criteria:**
- [ ] Signed out: any route redirects to `/login`
- [ ] Clicking the Mailpit link lands on `/today` signed in, and a reload keeps the session
- [ ] Sign out returns to `/login`

**Verification:**
- [ ] `npm test` (guard and login component tests)
- [ ] Manual: the full magic-link flow against the local stack via Mailpit

**Dependencies:** T3
**Files likely touched:** `src/app/app.routes.ts`, `src/app/core/auth.guard.ts`, `src/app/features/login/login.component.ts`, `src/app/features/login/auth-callback.component.ts`, `src/app/app.ts`
**Estimated scope:** M

## Task 5: Deploy to GitHub Pages against Supabase Cloud
**Description:** Add `.github/workflows/deploy.yml`: build, upload the Pages artifact, and deploy on push to main. Turn on GitHub Pages (Actions source). **Needs from the user:** the cloud project created, its URL and publishable key in `environment.prod.ts` (done in T3), and the Auth URL configuration from SPEC.md.

**Acceptance criteria:**
- [ ] `https://tesomas.github.io/WellRead/` loads, and `/WellRead/today` deep-links correctly
- [ ] The magic link from a real email signs in on the deployed site, and the session persists

**Verification:**
- [ ] Deploy workflow green
- [ ] Manual: sign in on laptop and on phone

**Dependencies:** T4
**Files likely touched:** `.github/workflows/deploy.yml`
**Estimated scope:** S

## Checkpoint 1: Foundation
- [ ] Spec success criterion 1 holds locally and deployed
- [ ] Lint, unit, db, build and CI all green
- [ ] **Review with the user before Phase 2**

---

## Phase 2: Core loop

## Task 6: Books schema, RLS and BooksRepository
**Description:** Migration for `books`: columns per the spec, `user_id default auth.uid()`, a status check, and RLS policies for select, insert, update and delete where `user_id = auth.uid()`. pgTAP tests with two users. Add the `Book` model and `BooksRepository` (list(all or reading), create, update, setStatus (setting `finished_on`), delete).

**Acceptance criteria:**
- [ ] User B cannot select, update or delete user A's books (pgTAP)
- [ ] Repository methods map rows to camelCase models and throw `RepositoryError` on error

**Verification:**
- [ ] `npx supabase db reset && npm run test:db && npm test`

**Dependencies:** T2, T3
**Files likely touched:** `supabase/migrations/<ts>_books.sql`, `supabase/tests/01_books_rls.test.sql`, `src/app/data/models.ts`, `src/app/data/books.repository.ts`, `src/app/data/books.repository.spec.ts`
**Estimated scope:** M

## Task 7: Books page
**Description:** `/books` lists books split into Reading and Finished. An add/edit dialog takes title (required) and author. A control marks a book finished or reading. Delete asks for confirmation; the warning about entries is added once entries exist (T9).

**Acceptance criteria:**
- [ ] I can add, edit, mark finished and delete a book, and the changes persist after a reload
- [ ] An empty title is rejected in the form

**Verification:**
- [ ] `npm test` (component tests with Material harnesses)
- [ ] Manual against the local stack

**Dependencies:** T6
**Files likely touched:** `src/app/features/books/books-page.component.ts`, `src/app/features/books/book-dialog.component.ts`, specs for both
**Estimated scope:** M

## Task 8: Prompt bank
**Description:** `scripts/gen-seed.mjs` parses `docs/prompt-bank.md` (plus the fixed summary prompt) into a migration with the `prompts` table (types incl. `summary`, `active`), RLS read-only for `authenticated`, and inserts. Add `npm run gen:prompts`. Write `PromptsRepository.listActive()`. Write the pure `PromptPicker`: `summary()`, `initial()` and `swap(current)`. Swap excludes the current prompt and those shown this session, resetting when the bank is exhausted. The RNG is injectable.

**Acceptance criteria:**
- [ ] The migration contains exactly 1 summary prompt and 40 bank prompts. Authenticated users can read them but not write (pgTAP)
- [ ] The picker never returns the summary as the bank prompt. Swap never returns the current prompt, and cycles through all 40 before repeating (unit tests)

**Verification:**
- [ ] `npm run gen:prompts && npx supabase db reset && npm run test:db && npm test`

**Dependencies:** T2
**Files likely touched:** `scripts/gen-seed.mjs`, `supabase/migrations/<ts>_prompts.sql`, `supabase/tests/02_prompts.test.sql`, `src/app/data/prompts.repository.ts`, `src/app/core/prompt-picker.ts` (+ spec)
**Estimated scope:** M

## Task 9: Entries and answers schema, RLS, create_entry RPC
**Description:** Migration for `entries` (unique `(user_id, book_id, entry_date)`, `on delete cascade` from books, `updated_at` trigger) and `answers` (`position` 1 or 2, a prompt snapshot, `body`). RLS on both. Add `create_entry(...)` as `security invoker`, which inserts everything atomically and requires a non-empty position-1 body. pgTAP: cross-user isolation, the unique conflict, atomicity (a bad answer rolls back the entry), and cascade when a book is deleted.

**Acceptance criteria:**
- [ ] The pgTAP tests listed above pass
- [ ] An empty summary is rejected by `create_entry`

**Verification:**
- [ ] `npx supabase db reset && npm run test:db`

**Dependencies:** T6, T8
**Files likely touched:** `supabase/migrations/<ts>_entries.sql`, `supabase/tests/03_entries.test.sql`
**Estimated scope:** S

## Task 10: EntriesRepository and local date
**Description:** Write `core/local-date.ts` (`today()` returning a local `YYYY-MM-DD`). Write `EntriesRepository`: `create` (RPC, mapping a unique violation to `EntryExistsError`), `listForDate(date)`, `list({ bookId? })` newest first with book title, `get(id)` with answers, `update(id, progress, answerBodies)`, `delete(id)`, and `exportAll()`. Add the `Entry` and `Answer` models.

**Acceptance criteria:**
- [ ] `today()` returns the local date near midnight for a non-UTC timezone (unit test with TZ set)
- [ ] A unique violation surfaces as `EntryExistsError`, and every method is unit tested with a mocked client

**Verification:**
- [ ] `npm test`

**Dependencies:** T9
**Files likely touched:** `src/app/core/local-date.ts` (+ spec), `src/app/data/entries.repository.ts` (+ spec), `src/app/data/models.ts`
**Estimated scope:** M

## Task 11: Today composer (single entry)
**Description:** `/today` composer: a book picker (books with no entry today, defaulting to the most recently journaled), an optional progress field, the summary prompt (required), a bank prompt (optional) with a **Swap** button that confirms if prompt 2 has text, and Save. On `EntryExistsError`, load the existing entry and show a snackbar. Update the Books delete dialog to warn that the book's entries will be deleted too.

**Acceptance criteria:**
- [ ] Spec success criterion 3: summary first, swap gives a different prompt, empty summary blocks Save
- [ ] Saved entry rows store the prompt text and type

**Verification:**
- [ ] `npm test` (component tests with mocked repos and a pinned RNG)
- [ ] Manual: write and save an entry locally, then check the rows in Supabase Studio

**Dependencies:** T7, T8, T10
**Files likely touched:** `src/app/features/today/today-page.component.ts`, `src/app/features/today/entry-composer.component.ts` (+ specs), `src/app/features/books/books-page.component.ts`
**Estimated scope:** M

## Task 12: Today list and "Add entry for another book"
**Description:** At the top of Today, list today's entries as cards (title and the start of the summary) that link to `/entries/:id`. After saving, the composer collapses into an **Add entry for another book** button. The button is hidden when no reading books are left without an entry, and the picker has a "Show finished books" toggle.

**Acceptance criteria:**
- [ ] Spec success criterion 3a: a second book's entry appears in the list, and the picker excludes books already journaled
- [ ] The button is hidden when every reading book has an entry today

**Verification:**
- [ ] `npm test`
- [ ] Manual: two books on the same day, locally, then on the phone after pushing

**Dependencies:** T11
**Files likely touched:** `src/app/features/today/today-page.component.ts`, `src/app/features/today/today-entry-card.component.ts` (+ specs)
**Estimated scope:** S

## Checkpoint 2: Core loop
- [ ] Push migrations to cloud with `npx supabase db push` (**ask the user first**)
- [ ] Spec criteria 2, 3, 3a and 4 hold (an entry written on the laptop shows on the phone)
- [ ] **Review with the user before Phase 3**

---

## Phase 3: History, edit, export

## Task 13: Entry detail page
**Description:** `/entries/:id` shows the book, date, progress, and each prompt with its answer. Edit mode allows changing the progress and answer bodies only (the summary can't be emptied). Delete asks for confirmation and then returns to the previous page.

**Acceptance criteria:**
- [ ] An edit persists across a reload. Prompts, book and date can't be edited
- [ ] Delete removes the entry and navigates back

**Verification:**
- [ ] `npm test`, then a manual check

**Dependencies:** T10
**Files likely touched:** `src/app/features/entry/entry-page.component.ts` (+ spec), `src/app/app.routes.ts`
**Estimated scope:** S

## Task 14: History page
**Description:** `/history` lists entries newest first, grouped by date, each showing the book title and a summary snippet linking to the detail page. A book filter (a select of all books) can be applied, and it's reflected in the URL query (`?book=`).

**Acceptance criteria:**
- [ ] Spec success criterion 5: newest first, and the filter shows only that book's entries
- [ ] Filtering survives a reload through the URL

**Verification:**
- [ ] `npm test`, then a manual check

**Dependencies:** T10 (T13 for the links)
**Files likely touched:** `src/app/features/history/history-page.component.ts` (+ spec), `src/app/app.routes.ts`
**Estimated scope:** S

## Task 15: Export
**Description:** A pure `toJsonExport(data)` and `toMarkdownExport(data)`. The Markdown has `# Book — Author`, then `## YYYY-MM-DD (progress)`, then `**Prompt**` followed by the answer, ordered by book and then date. `/export` has two buttons that download `wellread-YYYY-MM-DD.json` and `.md`.

**Acceptance criteria:**
- [ ] Spec success criterion 7, checked by formatter unit tests on fixture data
- [ ] The downloads open correctly

**Verification:**
- [ ] `npm test`, then a manual download

**Dependencies:** T10
**Files likely touched:** `src/app/features/export/export-format.ts` (+ spec), `src/app/features/export/export-page.component.ts`
**Estimated scope:** S

## Checkpoint 3: Features complete
- [ ] Spec criteria 5, 6 and 7 hold on the deployed site
- [ ] **Review with the user**

---

## Phase 4: Polish and hardening

## Task 16: PWA
**Description:** `ng add @angular/pwa`. Set the manifest name, theme color and `start_url` and `scope` to `/WellRead/`, and add icons. The service worker caches the app shell only, with no data caching.

**Acceptance criteria:**
- [ ] Lighthouse on the deployed site reports it installable
- [ ] It installs on the phone and opens to Today

**Verification:**
- [ ] Lighthouse PWA check and a manual install

**Dependencies:** T5
**Files likely touched:** `public/manifest.webmanifest`, `ngsw-config.json`, `angular.json`, `src/app/app.config.ts`, icons
**Estimated scope:** S

## Task 17: Playwright e2e happy path
**Description:** Add Playwright (Chromium) and `npm run e2e`. A helper fetches the magic link from the Mailpit API. Spec flow: sign in, add two books, write today's entry for each, check both on Today, open one from History, edit it, reload, and check the edit persisted.

**Acceptance criteria:**
- [ ] `npm run e2e` passes against the local stack and `ng serve`
- [ ] The test resets its user's data at the start, so it's re-runnable

**Verification:**
- [ ] `npx supabase start && npm run e2e`

**Dependencies:** T12, T14
**Files likely touched:** `playwright.config.ts`, `e2e/happy-path.spec.ts`, `e2e/mailpit.ts`, `package.json`
**Estimated scope:** S

## Task 18: Full CI
**Description:** Extend `ci.yml`: set up the Supabase CLI, `supabase start`, `db reset`, `test:db`, install Playwright browsers, and run e2e. Cache npm and Playwright.

**Acceptance criteria:**
- [ ] A PR runs lint, unit, db, e2e and build, and fails if any of them fail

**Verification:**
- [ ] A green run on a PR, plus a deliberately broken test confirms CI goes red (then revert)

**Dependencies:** T17
**Files likely touched:** `.github/workflows/ci.yml`
**Estimated scope:** S

## Checkpoint: Complete
- [ ] All 9 spec success criteria verified on the deployed site
- [ ] SPEC.md updated with anything that changed during the build
- [ ] **Final review with the user**
