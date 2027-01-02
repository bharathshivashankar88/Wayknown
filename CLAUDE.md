# Wayknown

A daily travel game. One country a day, five questions. You explore a map: each right answer opens four of its 20 squares and earns a stamp, and the rarer the answer, the rarer the stamp (Common to Legendary). Rankings and a passport keep score. See `docs/DESIGN.md` and `docs/GAME.md`.

The logo says "wayknown.", way and the dot in red, known in navy, and sentences say "Wayknown"; the tagline is "Know your way around the world." The name lives in `src/lib/brand.ts`, `index.html`, the manifest and the privacy page. Until 29 December 2026 the game was called roamly, a name an insurer uses; don't bring it back.

The bar for this project is high: it should feel like a premium, playful, hand-made product, not a generated app. Read `docs/DESIGN.md` before touching any screen.

## Stack

- Vite 8, React 19, TypeScript, Tailwind CSS v4 (tokens in `src/index.css` under `@theme`)
- Supabase (Postgres + auth + RPCs). The client is lazy-loaded so first paint stays fast.
- Fonts: Figtree (text), Source Serif 4 (logo, titles), self-hosted via `@fontsource-variable`
- No animation library: CSS keyframes and SVG. The one exception is OGL (WebGL, about 16 kB gzip, loaded after the first paint) for the globe on Home, with a flat CSS globe where WebGL is missing.
- Hosted on GitHub Pages: https://wayknown.com/ (every push to `main` deploys)

## Commands

```bash
npm install
npm run dev        # http://localhost:5173/Wayknown/
npm run lint       # oxlint
npm run build      # tsc -b && vite build; must pass before every commit
npm run preview    # serve the production build
```

`.env` holds the Supabase URL, and the publishable key. Both are meant to be public.

## Layout

```
src/
  App.tsx            loads today and the passport; hash routes #/ #/play #/play/again #/ranking(/week, /world) #/passport(/been) #/profile(/edit, /settings) #/t/code #/share(/map, /last) #/today #/c/IN(/play, /share, /share/map)
  index.css          design tokens, layout, perforated paper
  components/        Board (map grid and stamp row), Book (page-turning passport), Been (visited countries), Globe (the Earth on Home, drawn by lib/earth.ts), Route (plane between the five questions), HowToPlay (instructions for new players), ui (buttons, header, tabs, icons)
  screens/           Home, Play, Ranking, Passport, Profile, Share
  lib/
    brand.ts         name, tagline, link
    api.ts           typed server calls
    countries.ts     picture, faded picture and five stamps per country; the levels
    earth.ts         the WebGL Earth: drag, flick, tap a country
    postcard.ts      draws the 1080x1350 share picture
    supabase.ts      client + ensureSession()
public/art/<iso>/    art per country (webp)
public/art/world.json  world map and country shapes, built by scripts/world
supabase/migrations/ every database change, in order
art/                 paintings and the scripts that build stamps, landmarks and the Earth from them
docs/                DESIGN, GAME, CONTENT, ROADMAP, PRODUCTION (path to a public launch)
```

## Rules

1. **The server owns the game.** Timing, matching, scoring and the answer lists live in Postgres RPCs. Never send answer lists to the client, never score on the client. The client shows what the server returns.
2. **Every database change is a migration file** in `supabase/migrations/` named `YYYYMMDDHHMMSS_name.sql`, applied with the Supabase MCP `apply_migration` (or `supabase db push`). Never change the database by hand without a matching file.
3. **RLS on every table.** Helpers go in the `private` schema; public RPCs are `security definer`, `set search_path = ''`, and granted to `authenticated` only. Two exceptions anyone may call: `welcome()` (what a visitor sees before playing; no question, nobody's data) and `count_step()` (daily totals in `private.steps`, nothing about who). A player is made at their first game, not on arrival (`VISITOR` in `src/lib/api.ts`).
4. **Design tokens only.** Colours, fonts and easing come from `@theme` in `src/index.css`. No raw hex values in components.
5. **One screen at a time.** Build a screen, check it at 390×844, 375×667 and 360×740, check keyboard focus and reduced motion, then move on.
6. **Accessibility is part of done:** visible focus, labels on every control, text contrast ≥ 4.5, `prefers-reduced-motion` respected (including SMIL in SVG, gate it in JS).
7. **Fast:** the first screen loads without Supabase; images are webp, preloaded when they are the hero; keep the main bundle under 100 kB gzip.
8. **Copy is plain and warm.** Sentence case, active verbs, no jargon. Buttons say what happens ("Play today", "Continue"). Errors say what happened and what to do.
9. **Never claim a check you didn't run.** If you could not test against the real database, say so.

## Art

The owner makes all illustrations and drops them in. Do not generate or redraw art; build around the supplied images. What each country needs is in `docs/CONTENT.md`.

## Tools to use

- **frontend-design skill**: for any new screen or restyle
- **Supabase MCP**: schema inspection, migrations, advisors (`get_advisors` after every schema change)
- **21st.dev MCP** (`21st-ui` skill): look for a catalog component before hand-building a complex control; restyle it to our tokens. Needs an API key from https://21st.dev/mcp
- **Figma MCP**: if the owner shares Figma frames
- **Playwright**: screenshot each screen at the three sizes before calling it done; mock Supabase routes when offline

## Known shortcuts (fix before public beta)

- The Japan art was cut from mockups, so it is soft on large screens. Replace it with full-size originals.

## What to build next

See `docs/ROADMAP.md` and `docs/PRODUCTION.md`.

The original Expo prototype lives on the `archive/expo-mvp` branch for reference only. Do not merge from it.
