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

- **The map is the game, the stamp is the prize.** They must never look alike: the map has a gold frame and folds; only stamps have perforations.
- **The poster.** Home is the closed map filling the screen: washi paper, the sun, "Unfold {country}" inside it, one line and one button. Nothing else above the fold.
- **One look.** The poster swings open on the whole map for a moment, then it folds shut and the player opens it back piece by piece (`UnfoldMap`). Famous places open first, the best detail last.
- **The stamp lands.** `Reward`: the earned stamp thumps down, the dated postmark follows, the next stamp waits in shadow with exactly how many pieces it needs.
- **Covers use a flag's colours and a national motif**, not the flag itself: some countries restrict commercial use of their flag.

## Motion

- Ease: `ease-soft` (cubic-bezier(.22,1,.36,1)), 200–600 ms.
- Motion answers the player: an answer lands, a piece folds open, a stamp is inked. No ambient motion.
- Everything honours `prefers-reduced-motion`: swap movement for a fade or show the end state.

## Layout

- Mobile first, single column, max width about 440 px..
- On 375×667 the Home Start button and the whole Play screen must be visible without scrolling; the board may sit below the fold. Use `dvh` and clamp sizes to height.
- Safe areas: `viewport-fit=cover`, pad with `env(safe-area-inset-*)`.
- Keyboard open on Play: the input stays visible (`interactive-widget=resizes-content`).

## Screens

| Screen | Status | Notes |
|---|---|---|
| Home | built | the poster; ranking and the six stamps below the fold; after playing, today's stamp sits in the sun |
| Play | built | the map stamp opens as you answer, 6 rounds × 15 s, timer, chips of found answers |
| Reward | built | end of Play: stamp, postmark, level, next stamp, share card (1080×1350) |
| Atlas | later | the passport: every stamp collected, by continent, World Score |
| You | later | World Score (Been × Know), streak, settings, sign-in |

Navigation once Atlas and You exist: three tabs, Play, Atlas, You.

## Six stamps per country

Plainest to richest: Newcomer, Tourist, Explorer, Insider, Local, Wayfinder. Each has its own look, not a recolour. The top one is the richest.

## Done means

Screenshots at 390×844, 375×667 and 360×740 look right; keyboard-only play works; reduced motion checked; no console errors; `npm run build` passes.
