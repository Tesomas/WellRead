# Reading Journal

## Problem Statement
How might we get me thinking more actively about the book I'm reading, with a daily writing habit short enough to survive a busy day?

## Recommended Direction
A **reading companion**: each day I pick the book I read, optionally note where I am (chapter or page), and answer **one or two short prompts about what I just read**: something I noticed, a question I have, a prediction, a character's motive. Each entry belongs to one book. Past entries can be browsed by date or by book, and edited.

Prompts come from a **curated generic bank** in v1. The bank is tagged by type (noticing, questioning, predicting, character, theme), so each day's pair is varied. AI-generated questions about the book come in v1.1, through a server-side function, so the API key never reaches the browser. If the AI call fails, the app falls back to the bank.

The architecture is **single-user in practice but multi-user in shape**. There's real auth (a magic link for me alone), and every row carries a `user_id` with row-level security. A hosted Postgres backend with auth, such as Supabase, gives cross-device sync, and adding friends later becomes a matter of opening sign-ups, not a migration. The front end is a static SPA installable as a PWA, so it works well on a phone.

**Stack (decided):** an Angular front end and Supabase (Postgres, Auth, RLS). v1 needs no custom backend: the Angular app talks to Supabase directly, with RLS enforcing who owns what. The v1.1 AI prompts run in a Supabase Edge Function (TypeScript). An Express + TypeScript service is added only if the server-side logic outgrows edge functions, for example scheduled jobs or Thread's question generation.

## Key Assumptions to Validate
- [ ] **I'll actually use it most reading days.** Test: use the v1 for 3 weeks and count entries against days I read. Under ~50% means friction is too high, so cut to one prompt.
- [ ] **Generic prompts are good enough to deepen reading.** Test: after 2 weeks, mark which answers felt worth writing. If most feel rote, move AI prompts up.
- [ ] **AI prompts about the book are accurate and spoiler-free when given title, author and progress.** Test: before building, try 5 books (famous and obscure) by hand in a chat and judge the quality.
- [ ] **Logging progress (chapter or page) is worth the friction.** Test: make it optional and see whether I fill it in.

## MVP Scope
**In:**
- Books: add (title and author entered by hand), mark as reading or finished, list.
- Today screen: choose a book (defaults to the most recent), optional progress field, 2 prompts from the bank, answer, save. One entry per book per day.
- History: a list by date and a filter by book. Open, edit or delete a past entry.
- Prompt bank: about 40 curated prompts tagged by type. The prompt text is **copied into each answer**, so editing the bank never changes past entries.
- Auth with a magic link, a hosted DB with `user_id` and RLS on every table, PWA install.
- Export everything as JSON or Markdown, so I own my data.

**Sketch of the data model:**
- `books(id, user_id, title, author, status, started_on, finished_on)`
- `entries(id, user_id, book_id, entry_date, progress, created_at, updated_at)`, unique on `(user_id, book_id, entry_date)`
- `answers(id, entry_id, user_id, prompt_text, prompt_type, prompt_source, body)`
- `prompts(id, text, type, source)`. Bank rows are global. A later `user_id` column allows custom prompts.

**Out of v1, with v1.1 as the first follow-up:** AI-generated prompts (edge function, bank fallback).

## Not Doing (and Why)
- **Thread or recall loop (prompts from past entries).** It's the strongest differentiator, but it needs a few months of real entries to work with. It becomes v2, and the data model already supports it.
- **End-of-book memoir.** Also needs entries first. It's a natural v2 alongside Thread.
- **Book metadata lookup and covers (Open Library, Google Books).** Nice to have, but typing the title and author takes 10 seconds.
- **Kindle or Readwise highlight import.** Third-party integration work for a secondary feature.
- **Social, book clubs, sharing.** The tool is for me alone, and the schema leaves room for it later.
- **Offline-first or local-first sync.** Much harder than a hosted DB. Online-only is acceptable for a personal tool.
- **Streaks, reminders, gamification.** I'll find out first whether the habit holds without them.
- **Native mobile app.** A PWA covers the phone.

## Open Questions
- Are the 2 daily prompts fixed for the day, or can I reshuffle them? (Leaning towards a "shuffle" button.)
- If I read two books in a day, are those two entries, or one entry with a book switcher? (Leaning towards two entries.)
- Should finishing a book trigger a special "closing" prompt set? (A cheap bridge towards the memoir.)

