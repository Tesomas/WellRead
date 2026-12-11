# Spec: WellRead — V1

Source idea: [docs/ideas/reading-journal.md](docs/ideas/reading-journal.md)

## Objective

WellRead is a browser-based daily reading journal that pushes me to think more actively about the book I'm reading. Each day I pick a book, optionally note my progress, and answer short prompts about what I just read. Every entry belongs to one book, and I can browse and edit past entries.

**User:** me, on a laptop and a phone. The app is single-user in practice but multi-user in shape: real auth, and every row owned by a `user_id` with row-level security. Adding users later means opening sign-ups, not migrating data.

**User stories**
1. As the reader, I sign in with a magic link sent to my email, and stay signed in on each device.
2. I add a book (title, author), and can mark it *reading* or *finished*, edit it, or delete it.
3. On **Today**, I choose a book (defaulting to the one I wrote about most recently), optionally enter progress ("ch. 7", "p. 140"), answer **two prompts**, and save. The first is always the same: a short summary of what I read. The second is picked at random from the bank, and I can **swap** it for another one if I don't like it.
4. If I already have an entry for that book today, **Today** opens that entry for editing instead of showing new prompts.
4a. If I read several books today, I tap **Add entry for another book** to start a new entry for a different book. Today lists all of today's entries, one per book.
5. On **History**, I see my entries newest first and can filter by book. I can open any entry and edit its progress and answers, or delete it.
6. I can export all my data as JSON or as Markdown grouped by book.
7. I can install WellRead on my phone's home screen (PWA).

## Tech Stack

| Layer | Choice |
|---|---|
| Runtime | Node 24 LTS (pinned in `.nvmrc`; the current 20.18 is too old for current Angular) |
| Front end | Angular, latest stable at scaffold time: standalone components, signals, built-in control flow, no NgModules |
| UI | Angular Material (with CDK), one custom theme |
| Backend | Supabase: Postgres, Auth (magic link) and RLS, called through `@supabase/supabase-js` v2. No custom server in V1 |
| Local backend | Supabase CLI (`supabase` as a dev dependency) running the local stack in Docker |
| PWA | `@angular/pwa`: manifest plus a service worker that caches the app shell only, while data stays online-only |
| Unit tests | Vitest (Angular's default runner) |
| DB tests | pgTAP via `supabase test db` |
| E2E | Playwright (Chromium), using Mailpit from the local Supabase stack for magic-link emails |
| Lint/format | angular-eslint, Prettier |
| Hosting | Front end on GitHub Pages (`https://tesomas.github.io/WellRead/`), deployed by GitHub Actions. Database on Supabase Cloud free tier |

Future backend (not V1): Supabase Edge Function (TypeScript) for AI prompts in V1.1. Express + TypeScript only if server logic outgrows edge functions.

## Commands

```bash
nvm use                          # Node 24 from .nvmrc
npm ci                           # install
npx supabase start               # start local Supabase (Docker); prints local URL + anon key
npx supabase db reset            # re-apply migrations + seed.sql to local DB
npx supabase stop                # stop local stack
npm start                        # ng serve → http://localhost:4200
npm test                         # ng test (Vitest), single run
npm run test:watch               # Vitest watch mode
npm run test:db                  # supabase test db (pgTAP RLS tests)
npm run e2e                      # playwright test (requires local Supabase + ng serve)
npm run lint                     # ng lint
npm run format                   # prettier --write .
npm run build                    # ng build --configuration production --base-href /WellRead/ && copy index.html → 404.html
```

## Project Structure

```
.nvmrc
SPEC.md
docs/ideas/                     → idea one-pagers
src/
  environments/                 → environment.ts (local Supabase URL/anon key), environment.prod.ts (cloud URL/publishable key)
  app/
    app.config.ts, app.routes.ts
    core/                       → supabase.client.ts (injection token), auth.service.ts, auth.guard.ts, local-date.ts
    data/                       → *.repository.ts: the ONLY files that import supabase-js
      books.repository.ts
      entries.repository.ts     → entries + answers
      prompts.repository.ts
      models.ts                 → Book, Entry, Answer, Prompt types
    features/
      login/                    → magic-link request + "check your email"
      today/                    → daily entry screen
      books/                    → book list + add/edit dialog
      history/                  → entry list + book filter
      entry/                    → view/edit/delete a single entry (route: /entries/:id)
      export/                   → JSON + Markdown download
    shared/                     → small reusable components/pipes
  *.spec.ts                     → unit tests colocated with the file they test
supabase/
  config.toml
  migrations/                   → timestamped SQL migrations (schema + RLS)
  seed.sql                      → prompt bank (40 prompts, generated from docs/prompt-bank.md)
  tests/                        → pgTAP *.test.sql
e2e/                            → Playwright specs
.github/workflows/
  ci.yml                        → lint, unit, db tests, e2e, build on PRs
  deploy.yml                    → build + publish to GitHub Pages on push to main
```

### Environment files
- `environment.ts` (local dev) and `environment.prod.ts` (Supabase Cloud) are **committed**. They hold only the Supabase URL and the publishable/anon key, which are public by design. RLS protects the data.
- `angular.json` swaps `environment.ts` for `environment.prod.ts` in production builds (`fileReplacements`).
- `.gitignore` covers `.env*` and `supabase/.temp/`, alongside Angular's defaults.

### Data model (initial migration)

```
books    (id uuid pk, user_id uuid fk auth.users default auth.uid(), title text not null,
          author text, status text check in ('reading','finished') default 'reading',
          started_on date, finished_on date, created_at timestamptz)
entries  (id uuid pk, user_id uuid default auth.uid(), book_id uuid fk books on delete cascade,
          entry_date date not null, progress text, created_at, updated_at,
          unique (user_id, book_id, entry_date))
answers  (id uuid pk, entry_id uuid fk entries on delete cascade, user_id uuid default auth.uid(),
          position smallint (1|2), prompt_id uuid null fk prompts on delete set null,
          prompt_text text not null, prompt_type text not null,
          prompt_source text not null default 'bank', body text not null default '')
prompts  (id uuid pk, text text not null, type text check in
          ('summary','noticing','questioning','predicting','character','theme'), active boolean default true)
```

- RLS is on for every table. `books`, `entries` and `answers` allow all operations only where `user_id = auth.uid()`. `prompts` is read-only for `authenticated` and has no write policy.
- `answers.prompt_text` and `prompt_type` are **copied in** when an entry is saved, so editing the bank never changes past entries.
- `entry_date` is the **user's local calendar date**, computed on the client (`core/local-date.ts`), never `now()::date` on the server.
- `updated_at` is maintained by a trigger.

### Today screen layout
- **Top:** a list of today's saved entries, one card per book, showing the title and the start of the summary. Tapping a card opens that entry for editing.
- **Below the list:** the composer for a new entry. Its book picker lists only books that have **no entry today**, and defaults to the most recently journaled of those.
- **First visit of the day:** the composer is open.
- **After saving:** the new entry moves into the list and the composer collapses into an **Add entry for another book** button. The button is hidden when every *reading* book already has an entry today. Books marked *finished* can still be picked through "Show finished books" in the picker.
- **Same book twice:** two entries for the same book on the same day aren't allowed (unique constraint). To add more, edit the existing entry.

### Prompt behaviour
- **Prompt 1 (fixed):** the single active `summary` prompt, *"In a few sentences, summarize what you read today."*, shown first every day. It lives in the `prompts` table, so its wording can be changed in one place.
- **Prompt 2 (from the bank):** on each load of **Today** for a book with no entry yet today, one active non-summary prompt is picked at random. Nothing is stored until Save.
- **Swap:** a button next to prompt 2 replaces it with a different random bank prompt. It never repeats the current prompt, and avoids prompts already shown in this session until the bank runs out. If prompt 2 already has text, swapping asks for confirmation first. Swapping isn't available once the entry is saved.
- Save requires the summary to be non-empty. Prompt 2 can be left blank. It inserts the entry and both answers in one call, through a Postgres function `create_entry(book_id, entry_date, progress, answers jsonb)`, so a half-written entry is never stored.
- If the unique constraint fails (for example, saved meanwhile on another device), the app loads the existing entry and tells me.
- Editing an entry changes `progress` and answer `body` only. Prompts, book and date are fixed.

## Code Style

TypeScript strict mode. Standalone components with `inject()`, signals for state, built-in control flow (`@if`/`@for`), and OnPush change detection everywhere. File names are kebab-case (`entries.repository.ts`), classes PascalCase, and DB columns snake_case, mapped to camelCase in the repositories. Components never touch Supabase: they call repositories, which return typed models and throw typed errors.

```ts
// src/app/data/books.repository.ts
@Injectable({ providedIn: 'root' })
export class BooksRepository {
  private readonly db = inject(SUPABASE);

  async listReading(): Promise<Book[]> {
    const { data, error } = await this.db
      .from('books')
      .select('id, title, author, status, started_on, finished_on')
      .eq('status', 'reading')
      .order('created_at', { ascending: false });
    if (error) throw new RepositoryError('books.listReading', error);
    return data.map(toBook);
  }
}

// src/app/features/books/book-list.component.ts
@Component({
  selector: 'wr-book-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatListModule],
  template: `
    @for (book of books(); track book.id) {
      <mat-list-item>{{ book.title }} — {{ book.author }}</mat-list-item>
    } @empty {
      <p>No books yet.</p>
    }
  `,
})
export class BookListComponent {
  private readonly repo = inject(BooksRepository);
  protected readonly books = signal<Book[]>([]);
  constructor() { this.repo.listReading().then((b) => this.books.set(b)); }
}
```

Component selector prefix: `wr-`. Prettier defaults with `singleQuote: true` and `printWidth: 100`.

## Testing Strategy

| Level | Tool | What it covers | Location |
|---|---|---|---|
| Unit | Vitest | Repositories (mocked Supabase client), prompt picking (summary first, random bank prompt second, swap never repeats the current prompt and skips ones already shown), local-date helper, Markdown export formatting, component behaviour (Today lists today's entries, the composer's picker excludes books already journaled today, "Add entry for another book" is hidden when no reading books are left) | `src/**/*.spec.ts` |
| DB | pgTAP | RLS: user A cannot read, update or delete user B's books, entries or answers. Prompts are read-only. `create_entry` is atomic. Unique-per-day is enforced | `supabase/tests/*.test.sql` |
| E2E | Playwright | One happy path: sign in by magic link (via Mailpit), add a book, write today's entry, add a second book and write a second entry for today, check both appear on Today, find an entry in History, edit it, confirm the edit persisted | `e2e/` |

Coverage: no hard percentage. Every repository method and every rule in "Prompt behaviour" has a unit test. CI runs all three levels on every PR.

## Boundaries

- **Always:** run `npm run lint`, `npm test` and `npm run test:db` before committing. Make schema changes only as new migration files. Keep Supabase imports inside `src/app/data/` (plus the `core/` client provider). Enable RLS on every new table. Use the local date for `entry_date`.
- **Ask first:** adding npm dependencies beyond those listed above. Changing the data model or RLS policies. Editing an already-applied migration. Changing CI or deploy workflows. Anything touching the Supabase Cloud project (config, auth settings, migrations pushed to it).
- **Never:** commit the Supabase **service-role** key or any secret (the URL and anon/publishable key are public by design and committed in the environment files). Disable RLS. Skip or delete failing tests to get CI green. Force-push `main`.

## Success Criteria

1. Signing in with a magic link works locally (Mailpit) and on the deployed site, and the session persists across reloads.
2. A second test user cannot see or change the first user's data, as proven by the pgTAP tests.
3. **Today**: with a book selected and no entry today, the summary prompt appears first and one bank prompt second. Swap replaces the second prompt with a different one. Saving with an empty summary is blocked. After saving, the entry appears in Today's list with the same prompts when reopened.
3a. **Multiple books:** after saving an entry, "Add entry for another book" opens a new composer whose picker excludes books already journaled today. Saving gives a second entry in Today's list, and both show in History under the same date.
4. An entry written on the laptop shows up on the phone after a refresh.
5. **History** lists entries newest first. Filtering by book shows only that book's entries. Editing an answer and reloading shows the edit, and deleting removes it.
6. Deleting a book asks for confirmation and removes its entries.
7. JSON export contains all books, entries and answers. Markdown export groups entries by book, with dates as headings and prompt and answer pairs below.
8. Production build deploys to `https://tesomas.github.io/WellRead/`, deep links such as `/WellRead/history` load directly, and Lighthouse reports it installable as a PWA.
9. CI (lint, unit, db, e2e, build) passes on `main`.

## Out of Scope (Deferred)

- AI-generated prompts about the book: V1.1, through a Supabase Edge Function with fallback to the bank.
- Thread or recall loop (prompts built from past entries): V2, needs real entries first.
- End-of-book memoir or "closing" prompts: V2.
- Book metadata lookup and covers (Open Library): typing a title is enough.
- Kindle or Readwise highlight import: integration cost for a side feature.
- Editing an entry's book or date: delete and re-create instead.
- Offline writing or local-first sync: online-only is fine for a personal tool.
- Streaks, reminders, gamification: first test whether the habit holds without them.
- Multi-user sign-up, social, sharing: the schema supports it, but nothing is built for it.
- Custom or user-written prompts: a `prompts.user_id` column comes later.
- Fiction vs nonfiction (`books.kind`) to filter prompts: possibly later. The bank is worded to work for both.

## Supabase Cloud Setup (done by the user)

1. Create the project, then copy the **Project URL** and the **anon / publishable key**. Put them in `environment.prod.ts`. Never share the service-role / secret key.
2. Auth → URL Configuration: set Site URL to `https://tesomas.github.io/WellRead/`, and add it plus `http://localhost:4200` to the Redirect URLs.
3. Auth → Providers → Email: magic link on.
4. After signing in once, turn off "Allow new users to sign up".
5. Migrations are pushed with `npx supabase link` + `npx supabase db push`. This is an ask-first action each time.

## Open Questions

None. All resolved.
