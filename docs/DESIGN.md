# Design

The owner's mockups and stamp sheet (24 Dec 2026) are the reference. Match them; don't reinvent them.

**The feeling:** a warm, well-printed postage stamp on clean white paper. Calm, generous, one thing to do per screen.

- **You explore a map, you earn stamps.** They must never look alike: maps have a ruled frame and no perforations; only stamps are perforated.
- **The map** (`components/Board.tsx`) hides under 20 faded squares, 4 across and 5 down. Each right answer opens one row of four, from the bottom up. A miss leaves its row closed. Home shows two open squares as a teaser before playing.
- **The stamp row** under the map shows the five levels as small square stamps: in colour once earned, a pale sketch when not. The tall stamps appear when one is won, in the passport and on the postcard.
- **The reward moment:** the stamp lands large, with its level, points and how many travellers say the same.
- **Been there** is a second, separate board: a world map printed as one big stamp, plus one small stamp per visited country in its continent's ink. Its shapes come from map data, never drawn by hand.
- **One red button per screen.** Second choices are outlined; third choices are teal text links.
- **Colours** are tokens in `src/index.css`. Navy text on warm white, red for action, amber for "now", teal for links.
- **Type:** Figtree for everything, Source Serif 4 for the logo and titles. No all-caps labels.
- **Motion** only answers the player: a part gains colour, a small stamp pops, a wrong answer nudges the box. All of it respects reduced motion.
- **Words:** short and warm. "Correct! Destination unlocked." "Not on our list. One more try."

**Sizes:** play must fit without scrolling at 390×844, 375×667 and 360×740. From 860 px wide the map stands beside the questions.

**Honesty:** never show a stamp in colour that the player hasn't earned. Say "we expect" until an answer's share comes from at least 100 real answers. Countries without questions are faded and say "coming soon".
