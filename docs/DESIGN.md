# Design

The owner's mockups and stamp sheet (24 Dec 2026) are the reference. Match them; don't reinvent them.

**The feeling:** a warm, well-printed postage stamp on clean white paper. Calm, generous, one thing to do per screen.

- **You explore a map, you earn stamps.** They must never look alike: maps have a ruled frame and no perforations; only stamps are perforated.
- **The map** (`components/Board.tsx`) hides under 20 faded squares, 4 across and 5 down. Each right answer opens one row of four, from the bottom up. A miss leaves its row closed. Home shows two open squares as a teaser before playing.
- **The stamp row** under the map shows the five levels as small square stamps: in colour once earned, a pale sketch when not. The tall stamps appear when one is won, in the passport and on the postcard.
- **The reward moment:** the stamp lands large, with its level, points and how many travellers say the same.
- **Been there** is a second, separate board: a world map printed as one big stamp, plus one small stamp per visited country in its continent's ink. Its shapes come from map data, never drawn by hand.
- **One red button per screen.** Second choices are outlined; third choices are teal text links.
- **Colours** are tokens in `src/index.css`. Navy text on ivory, red for action, amber for "now", teal for links.
- **Logo:** the owner’s slanted lettering, “way” and the dot in red, “known” in navy; pale red and ivory on dark; all gold on the passport cover. Outlines come from `art/build_logo.py` (it also makes the favicon and app icons), the link picture from `art/build_share.py`. In the app use `Wordmark` from `components/ui.tsx`, on a canvas `drawLogo` from `lib/drawlogo.ts`; never type the logo in a font.
- **Type:** Figtree for everything, Source Serif 4 for titles. No all-caps labels.
- **Motion** only answers the player: a part gains colour, a small stamp pops, a wrong answer nudges the box. All of it respects reduced motion.
- **Words:** short and warm. "Correct! Destination unlocked." "Not on our list. One more try."

**Sizes:** play must fit without scrolling at 390×844, 375×667 and 360×740. From 860 px wide the map stands beside the questions.

**Honesty:** never show a stamp in colour that the player hasn't earned. Say "we expect" until an answer's share comes from at least 100 real answers. Countries without questions are faded and say "coming soon".

## Wide screens, ranking and passport

- From 860px up, a faint world map sits behind every page, the map grows to the height of the window, and the question sits on its own postcard with a place for the stamp.
- **Ranking**: overall, or one game at a time, for today, the week, all time or friends. One table: place, traveller, stamps (a bar in the five level colours; for the four newer games how many were played), points (a bar against the leader). The player's own row is always on it, in red paper. One sentence above says where they stand.
- **Passport** (`components/Book.tsx`): a ring-bound album on phones, an open booklet on wide screens. The buttons under it carry the name of the page they open. Never use a country's official emblem on its page: its landmark stands there.

## The owner's mockups of 26 December 2026

The principle: every screen should make the player feel like a traveller, not somebody taking a quiz.

- **Palette:** atlas navy #102B40, ivory #FAF3E5, vermilion #CB2919, ocean teal #126D70.
- **Home order:** the tagline, the whole globe, a row of every open country's stamp to swipe through (`Strip.tsx`, west to east, today's in the middle), and the ticket. The stamp in the middle, the country in front on the globe and the ticket are always the same country, whichever of them was touched.
- **How to play** (`games/Help.tsx`): every game has one picture, three steps and its points. A "?" opens it beside each game, and it comes by itself the first time a game is opened on a device, before any clock starts. Examples are never real questions.
- **Name, country, animal** save by themselves the moment they are chosen (`EditIdentity`), also when the page is left at once.
- **Globe:** what can be played is in full colour with its landmark and a large bold name; a country that isn't open yet is plain paper with a small grey name. No flags. Seven quiet map colours, inked borders, the relief engraved like the stamps (`art/build_globe.py` paints it, the shader in `lib/earth.ts` draws the lines and pales the closed ones, `lib/names.ts` writes the names). A name stands at the foot of its landmark, or beside it where that is taken; today's country is named first. A red dot stands on every open country. The whole globe is always in view with air around it: never larger than 90% of a phone's width.
- **Ceremony** (`Ceremony` in `screens/Play.tsx`): the four squares turn over, the stamp rises out of the map, flies into the passport page and is cancelled. Continue works at any moment.
- **Emblems** (`Emblem` in `components/ui.tsx`): `public/art/emblems/<animal>.webp`, one of the owner's engravings for each of the 24 animals in `private.random_name()`. A compass stands in for any other name. A new animal needs its engraving first.
- **Postcard** (`drawPostcard`): map, score, rarest stamp, every stamp of the day, and who sent it. It is what players share first; the stamp alone is at `#/share/stamp`.
- **Real shapes only:** outlines come from the map data, stamps from `art/build_covers.py`. Mockups are a guide to mood, not geography.
- Details cut from the mockups: `art/build_home.py`, `art/build_screens.py`.

## One stamp design for every country

`python3 art/build_covers.py` makes them all: the cover stamps on Home (`public/art/cover`), the five level stamps and the flags (`public/art/flags`). Same paper, frame, name scroll and flag plaque; only the painting, colour and names change. Never give one country its own stamp design. The globe (`components/Globe.tsx`, drawn by `lib/earth.ts` with the free library OGL) is painted by `art/build_earth.py` from the owner's Japan map stamp: its sea, boats, whale and compass, raised gold coasts, and gold leaf on open countries only. No cartoon animals: the owner found them childish. Borders come from Natural Earth's India-view file, so India has its official border. The landmarks standing on it are cut from the owner's paintings by `art/build_landmarks.py`. When a country opens, add it to `PINS`, to `OPEN` in `build_earth.py`, and cut its landmark.

## The passport

Kept as empty as a real one (owner's decision, 28 December 2026): paper nearly white, a page of contents, then two facing pages a country: the visa alone on the left, entry stamps in one plain ink on the right, only the gold seal with a picture. Missing stamps are one line at the foot, never empty frames. The cover has the real colour of home's passport (`leather` in `lib/looks.ts`) with a landmark in gold leaf, or the country's shape. An unofficial passport, and it says so on the cover, the photo page and every foot. Never a real country's coat of arms, and never a real passport's layout copied.

- **Pages are drawings.** `src/components/PassportPages.tsx` draws each page as one SVG of 360 by 500 units, styled with attributes only, so `src/lib/pageshot.tsx` can turn the very same drawing into the 1080x1350 share picture. Buttons are laid over it.
- **Paper:** each country has security paper of its own (`art/build_passport.py`): seigaiha waves for Japan, a jaali screen for India, a piazza's oval for Italy, papyrus and lotus for Egypt, the Copacabana pavement for Brazil, papel picado for Mexico. The country's landmark is the watermark, engraved from the owner's painting.
- **Visa:** a full-colour sticker with the best stamp earned.
- **Entry stamps:** one shape per level (box, oval, hexagon, gate, gold seal), one ink per level, the place cut from the painting, the day it was first earned. Tapping one shows it close up.
- **Been there:** the country's outline in the ink of its continent. No date, because the player gave none.
- **Private** until the player shares a page. The Google photo is never on a shared picture.
- A new country needs an entry in `src/lib/looks.ts` and a page in `art/build_passport.py`.

## Colours

White pages and dark blue text (28 December 2026, instead of ivory). Actions are red and white: red buttons, white buttons with a red edge, red links. Ivory stays on things made of paper: tickets, stamps, engravings. An icon shakes when it is pressed or chosen, and Android phones buzz with it; neither happens with reduced motion.

## Countries drawn as maps

Until a country is painted, its stamp, cover and passport page show its own engraved relief map in the same frame and level colours. On the globe only painted countries carry a landmark; the rest can still be tapped. The full list has its own page, `#/countries`, with a search box. Names never break in the middle of a word.

## One thing on each screen (the owner's wish, 28 December 2026)

- **Home** fits one screen without scrolling: the globe is the page, wider than a phone, with the question above it and a slim ticket for the next country over its foot; all countries are behind the search icon; at most one line of news. Tapping a country on the globe puts it on the ticket.
- **A country** opens with its painted stamp beside its name, then its games: what each one is, and the score to beat. The rules come by themselves the first time, and stay behind the "?" inside each game. On a wide screen the country stays on the left, its games on the right, all in view.
- **All countries** is a gallery of the painted stamps, never a list of small icons. The artwork is the best thing we have: show it large.
- **Page titles** all use `Heading`, with its gold flourish. The faint map behind wide pages keeps to the edges; nothing is read over a coastline.
- The trail, challenges and friends live on the profile; titles are folded away there.
- **Ranking** is the player's place and ten names with points. The period is a switch; the country and the game are menus (`ranking_in`). Every country page links to its own ranking. Stamps are seen on a traveller's own page.
- **Passport** is the book, two arrows, Contents and Share. Real travels open from the first line of Contents.
- **Three tabs:** Home, Ranking, Passport. Every country is always open, so there is no Today tab; today's country is only the first suggestion on Home.
- **Scores to beat** (`to_beat`): under a country's name the day's leader, on each game the best single go today. Tapping the first opens the country's ranking.

## Rules from the UX review (29 December 2026)

- One red button on a page. In a country only the next game's Play is red (`.five-game.next`); the others, and Share, are outlined.
- Every game ends the same way: the score, the Way Score rising (`games/Rise.tsx`), one way on (`Onward`), and small links below. A perk comes after them.
- Always say how far there is to go: "3 of 5 games played, 2 to go".
- Something changes the moment a finger lands: buttons say what they are doing while the server answers, and pages show their outline (`games/Outline.tsx`). Home and a country start from what the device saw last the same day (`lib/kept.ts`), never a running game, and it is cleared when a player signs out.
- Every game has a cross that leads to its country (`close` on `Page`).
- Anything to tap is at least 44 px. Countries that can't be played yet are paler on the globe.
