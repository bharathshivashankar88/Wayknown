# Design

## The feeling

A passport you are proud of. Warm paper, bright stamps, a painted country that lights up as you prove you know it. Playful and collectible, never childish; premium, never corporate. Think of a beautifully printed travel journal that happens to be a game.

What it is not: dark dashboards, neon, glassmorphism, generic SaaS cards, stock gradients, emoji confetti.

## Palette

| Token | Hex | Use |
|---|---|---|
| `paper` | #FFF5E3 | page background, passport cream |
| `paper-deep` | #F6E5C6 | wells, inactive chips, dividers |
| `stamp` | #FFFCF5 | stamp paper, raised surfaces |
| `coral` | #E94F37 | the one primary action per screen, flags |
| `coral-deep` | #C23A24 | pressed state, coral text on paper |
| `lagoon` | #087E83 | progress, success, focus ring |
| `lagoon-deep` | #06595D | links and small lagoon text (contrast) |
| `sun` | #FFC547 | light, glow, rare finds, sparkle |
| `ink` | #172E3C | text |
| `ink-soft` | #4B5D68 | secondary text (6.4:1 on paper) |
| `dusk` | #1A2540 | the unlit night inside a stamp |

One coral action per screen. Sun is reserved for light and reward, so it keeps meaning something.

## Type

- **Fraunces** (variable, optical size) for headlines, stage names, stamp captions. Set large, tight leading, `text-balance`.
- **Inter** for everything else. Body 16–17 px, line height 1.5, lines under 70 characters.
- No all-caps labels, no eyebrow text above headings, no single accented word inside a headline.

## Signature elements

- **The hero.** Home shows `heroFor(iso)` from `src/lib/countries.ts`: today a crop of the journey painting. A dedicated `public/scenes/<iso>/hero.webp` (landscape, about 16:10) can replace it with one line.
- **The stamp.** Reserved for Result and the share card (Home no longer uses it). Perforated edge (`.perforated`), country painting inside, postmark ring with date and score. Its light goes from dusk to fully lit in layers: dusk → landmarks → streets → lit → stars. This is the hero of Home and the share card.
- **The trail.** On Play, the journey painting is fixed and the path drawn on it is the progress bar. Four flags mark Tourist, Explorer, Insider, Wayfinder. The walked part glows sun; a marker walks forward on each correct answer with a small sparkle.
- **Light as reward.** Rare answers make more light. Every animation should feel like a light coming on, not a score ticking.

## Motion

- Ease: `ease-soft` (cubic-bezier(.22,1,.36,1)), 200–600 ms.
- Motion answers the player: an answer lands, the marker walks, a flag is reached, a stamp is inked. No ambient motion except the gentle float of the Home stamp and star twinkle.
- Everything honours `prefers-reduced-motion`: swap movement for a fade or show the end state.

## Layout

- Mobile first, single column, max width about 440 px centred on larger screens.
- On 375×667 the Home Start button and the whole Play screen must be visible without scrolling; the board may sit below the fold. Use `dvh` and clamp sizes to height.
- Safe areas: `viewport-fit=cover`, pad with `env(safe-area-inset-*)`.
- Keyboard open on Play: the input stays visible (`interactive-widget=resizes-content`).

## Screens

| Screen | Status | Notes |
|---|---|---|
| Home | built | "Thursday's travel quiz", "How well do you know Japan?", hero painting with postmark, the 6 round topics, Start button, then Today's travellers board (stage ladder, your rank, rarest answer) |
| Play | built | trail on the journey art, 6 rounds × 15 s, timer, chips of found answers |
| Result | next | stage reached, stamp inked with rarity tier, best rare answer, share card, challenge a friend |
| Atlas | later | the passport: every stamp collected, by continent, World Score |
| You | later | World Score (Been × Know), streak, settings, sign-in |

Navigation once Atlas and You exist: three tabs, Play, Atlas, You.

## Stamp rarity tiers (for Result and Atlas)

Common (paper border), Uncommon (lagoon ink), Rare (coral ink, light foil), Legendary (sun foil, animated shine once). Tier comes from the stage reached that day.

## Done means

Screenshots at 390×844, 375×667 and 360×740 look right; keyboard-only play works; reduced motion checked; no console errors; `npm run build` passes.
