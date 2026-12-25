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

## Wide screens, ranking and passport

- From 860px up, a faint world map sits behind every page, the map grows to the height of the window, and the question sits on its own postcard with a place for the stamp.
- **Ranking**: the top three stand on plinths cut from the country's picture; empty places say "Could be you". Beside or below it is the player's own stamp with its rank, the points needed to pass the next player, and the time left today.
- **Passport** (`components/Book.tsx`): a booklet. The cover opens by itself, pages turn (buttons, arrow keys, swipe), and stamps land the first time a page is opened. Order: identity, one page per country played, places visited (nine to a page), then pages kept for coming countries. Two pages at a time on wide screens, one on phones.

## One stamp design for every country

`python3 art/build_covers.py` makes them all: the cover stamps on Home (`public/art/cover`), the five level stamps and the flags (`public/art/flags`). Same paper, frame, name scroll and flag plaque; only the painting, colour and names change. Never give one country its own stamp design. The globe (`components/Globe.tsx`, drawn by `lib/earth.ts` with the free library OGL) is painted by `art/build_earth.py` from the owner's Japan map stamp: its sea, boats, whale and compass, raised gold coasts, and gold leaf on open countries only. No cartoon animals: the owner found them childish. Borders come from Natural Earth's India-view file, so India has its official border. The landmarks standing on it are cut from the owner's paintings by `art/build_landmarks.py`. When a country opens, add it to `PINS`, to `OPEN` in `build_earth.py`, and cut its landmark.
