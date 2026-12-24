# From prototype to production

Work through the phases in order. One phase per Claude Code session, one branch per phase, reviewed before merging. Do not start a phase until the previous one's "Done when" list is true. Check current Supabase docs before using an auth or security feature.

## Where we stand

Already solid: the server owns timing, matching, scoring and levels; answer lists never reach the browser; RLS is on for every table; every schema change is a migration file.

Not safe for the public yet:
- everyone falls back to one shared demo account, whose password is in this public repo and its history
- one database serves both testing and real players, with no backups on the free plan
- no automated tests; a bug can reach players on any push to `main`
- no rate limits of our own on game calls, no error reporting, no way to delete an account

## Phase 1: Accounts

Built on the `accounts` branch: the profile page (`src/screens/Profile.tsx`), saving with Google (`src/lib/supabase.ts`, `src/lib/returning.ts`), sign out, delete, and migration `20261224200000_accounts_security.sql` (no table rights for players, daily limits, profile functions). It must be applied before the branch is merged.

Still open: owner switches on anonymous sign-ins, manual linking and Google; then remove the demo fallback and user. Emailed codes wait for our own domain (Supabase's built-in email only reaches the project's team, 2 an hour). Turnstile comes before launch. Known gap: someone can sign out and play the same day again as a new traveller.

- Anonymous sign-in for every new visitor (owner turns it on in the dashboard), with Cloudflare Turnstile.
- "Save my stamps": link the anonymous user to Google or an emailed code, keeping the same user id and all stamps. No passwords.
- Signing in on a second device; what happens when that device already has anonymous plays (keep the saved account's plays, never merge two scores for one day).
- Sign out, and delete my account and data.
- Remove the demo fallback, `VITE_DEMO_*`, and the demo user.

Done when: two devices are two players on the board; an anonymous player can save their stamps and see them on another device; no credentials remain in the repo.

## Phase 2: Safety net

- Separate Supabase projects for test and production; preview deploys use test only.
- Database tests (pgTAP): scoring, two tries per question, one counted game a day, practice never counted, and that player A can never read or change player B's rows.
- End-to-end tests (Playwright): open, answer five questions, earn a stamp, save an account.
- GitHub Actions run lint, types, build and all tests on every pull request; `main` is protected.

Done when: a deliberately broken scoring rule or RLS policy fails the build.

## Phase 3: Security review

- Review every `security definer` function and grant; drop unused ones (`start_dig`, `finish_dig`, `today_dig`, `today_journey`, `today_board`, the old question RPCs).
- Games for fun and new names are capped at 30 a day per player (`private.spend`). Tries and input length are capped too.
- Tune Supabase auth rate limits (anonymous sign-ins are limited per IP address, which matters for offices and colleges sharing one connection).
- A Content Security Policy is set by a meta tag in built pages (`vite.config.ts`). Move it to real headers, with frame-ancestors, once the host allows them; GitHub Pages does not.
- Dependency and secret scanning on GitHub. Remove stale anonymous users on a schedule, never ones who saved an account.
- Try to cheat: call the RPCs directly, replay requests, change ids, submit after time, play ahead of the date.

Done when: Supabase advisors are clean or each remaining note is explained in this file, and every cheat attempt is a test.

## Phase 4: Launch

- Final name, cleared by a trademark search in each launch country; own domain and a host with preview deploys and headers.
- Paid Supabase plan for production: daily backups and no pausing. Restore a backup once to prove it works.
- Error reporting and uptime alerts. Privacy-friendly analytics: started, finished, shared, came back next day.
- Privacy policy and terms, including children's data. Have a lawyer check them against India's DPDP Act and the rules of other launch countries.
- Load test the daily peak: many players starting in the same minute.

Done when: an alert reaches the owner's phone within minutes of a forced error, and a backup has been restored.

Ideas agreed for later: past countries stay open to play once each, for stamps and World points, when there is a second country.

## Phase 5: Content that never runs dry

- An admin-only screen to add a country, its 5 questions and answers, and schedule it; admin rights checked on the server.
- A review queue of common "not on our list" guesses (`dig_misses`).
- At least 14 countries scheduled ahead, and an alert when fewer than 7 are left.
