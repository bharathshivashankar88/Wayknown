# Wayknown

A daily travel trivia game. Each day the player takes a short journey through one country: 6 rounds of 15 seconds, each asking them to name things from that country (dishes, cities, places, festivals, words, arts and sports). Common answers count a little; rare answers count a lot. Every right answer folds open a piece of the country's map (24 pieces; a rare answer opens two). How much they open decides which of the country's six stamps they earn that day. Later, the game grows into a travel network (see `docs/ROADMAP.md`).

The bar for this project is high: it should feel like a premium, playful, hand-made product, not a generated app. Read `docs/DESIGN.md` before touching any screen.

## Stack

- Vite 8, React 19, TypeScript, Tailwind CSS v4 (tokens in `src/index.css` under `@theme`)
- Supabase (Postgres + auth + RPCs). The client is lazy-loaded so first paint stays fast.
- Fonts: Fraunces (display) and Inter (text), self-hosted via `@fontsource-variable`
- No animation library: CSS keyframes and SVG. Add one only if CSS genuinely cannot do it.
- Hosted on GitHub Pages: https://bharathshivashankar88.github.io/Wayknown/ (every push to `main` deploys)

## Commands

```bash
npm install
npm run dev        # http://localhost:5173/Wayknown/
npm run lint       # oxlint
npm run build      # tsc -b && vite build; must pass before every commit
npm run preview    # serve the production build
```

`.env` holds the Supabase URL, the publishable key and a demo login (see "Known shortcuts").

## Layout

```
src/
  App.tsx            hash router: #/ Home, #/play Play
  index.css          design tokens, fonts, shared keyframes
  components/        Poster, Doors, UnfoldMap, Reward, StampSet, TodayBoard, Postmark, Button, Wordmark
  screens/           Home, Play (one file per screen)
  lib/
    supabase.ts      client + ensureSession()
    game.ts          typed RPC calls (journey and single-prompt)
    today.ts         today's journey for Home
    stages.ts        six levels by pieces open (mirrors private.stage_of)
    share.ts         draws the 4:5 share card and opens the share sheet
    maps.ts          per-country art: map, cover, opening order, six stamps
public/scenes/<iso>/ art per country (webp)
supabase/migrations/ every database change, in order
docs/                DESIGN, GAME, CONTENT, ROADMAP, PRODUCTION (path to a public launch)
```

## Rules

1. **The server owns the game.** Timing, matching, scoring and the answer lists live in Postgres RPCs. Never send answer lists to the client, never score on the client. The client shows what the server returns.
2. **Every database change is a migration file** in `supabase/migrations/` named `YYYYMMDDHHMMSS_name.sql`, applied with the Supabase MCP `apply_migration` (or `supabase db push`). Never change the database by hand without a matching file.
3. **RLS on every table.** Helpers go in the `private` schema; public RPCs are `security definer`, `set search_path = ''`, and granted to `authenticated` only.
4. **Design tokens only.** Colours, fonts and easing come from `@theme` in `src/index.css`. No raw hex values in components.
5. **One screen at a time.** Build a screen, check it at 390×844, 375×667 and 360×740, check keyboard focus and reduced motion, then move on.
6. **Accessibility is part of done:** visible focus, labels on every control, text contrast ≥ 4.5 (white on coral only at 19px bold or larger; links use `lagoon-deep`), `prefers-reduced-motion` respected (including SMIL in SVG, gate it in JS).
7. **Fast:** the first screen loads without Supabase; images are webp, preloaded when they are the hero; keep the main bundle under 100 kB gzip.
8. **Copy is plain and warm.** Sentence case, active verbs, no jargon. Buttons say what happens ("Light up Japan", "Next round"). Errors say what happened and what to do.
9. **Never claim a check you didn't run.** If you could not test against the real database, say so.

## Art

The owner makes all illustrations (in ChatGPT) and drops them in. Do not generate or redraw art; build around the supplied images. Each country needs:
- `map.webp`: the open map (portrait, about 2:3), no perforations: those belong to stamps
- `stamps/`: six stamps, plainest to richest, each 720×760 with a 216×228 `-small` copy
- `cover.webp`: the closed cover in the flag's colours with a national motif (see `docs/CONTENT.md`)

## Tools to use

- **frontend-design skill**: for any new screen or restyle
- **Supabase MCP**: schema inspection, migrations, advisors (`get_advisors` after every schema change)
- **21st.dev MCP** (`21st-ui` skill): look for a catalog component before hand-building a complex control; restyle it to our tokens. Needs an API key from https://21st.dev/mcp
- **Figma MCP**: if the owner shares Figma frames
- **Playwright**: screenshot each screen at the three sizes before calling it done; mock Supabase routes when offline

## Known shortcuts (fix before public beta)

- Demo auto-login: `ensureSession()` tries anonymous sign-in, then falls back to `VITE_DEMO_EMAIL` / `VITE_DEMO_PASSWORD`, which sit in the public repo. Once anonymous sign-ins are switched on in Supabase, remove the fallback and rotate the demo password.
- `oxlint` warns about refs read during render in `Play.tsx`; refactor to state or effects.
- `game.ts` still exports the old single-prompt calls (`startPlay`, `submitGuess`, `finishPlay`); `submitGuess` is still used by journeys, the other two can go once nothing uses them.

## What to build next

See `docs/ROADMAP.md`. In short: more countries, then Atlas (the passport of stamps), then You.

The original Expo prototype lives on the `archive/expo-mvp` branch for reference only. Do not merge from it.
