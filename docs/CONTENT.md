# Adding a country

1. **Art from the owner** (never generated here): one map of the country in full colour (portrait, about 5:6, no text or markers), and five tall stamps, one per level, from the famous to the hidden. Large files, one image each.
2. **Prepare it** in `public/art/<iso>/`: `colour.webp` (1080 wide), `faded.webp` (the same picture, pale and warm), `stamp-1..5.webp` (560x1130), `-small` copies (168x339) and `scene-1..5.webp` (220 square, cut from the stamp).
3. **Register it** in `src/lib/countries.ts`: size, two teaser squares, five stamp names.
4. **Questions.** Five prompts (`seconds` 86400), 45 to 85 answers each with other spellings, a journey, and a `dig_schedule` date. Leave out any answer the question or a stamp gives away; put a place question first. This repository is public, so load questions straight into the database and never commit them. When the schedule runs out, the last scheduled day keeps showing, so add days before then.
5. Remove it from `COMING_SOON`.

Check country shapes and borders on stamps against a reliable map, India's above all: showing its borders incorrectly is a legal matter in India.

Japan's `colour.webp` was rebuilt from the owner's two screen mockups, where only 9 of 20 squares were in full colour. Replace it (and `faded.webp`) when the owner sends a clean full-colour map.

Question banks hold the answers, and this repository is public: load new ones straight into the database and never commit them.

## Open countries from one painting

With only one landscape stamp painting, `python3 art/build_country.py <iso>` makes everything a country needs (map, five level stamps, row pictures, "next time"). Add it to `PACKS` in `countries.ts`, a `flag.svg`, and load sets of five questions with `pack = true` on the journey (as many sets as you like; players get one a day) (private, straight into the database). When the owner paints a real map and five places, use `build_stamps.py` instead.

## A country with its five paintings

Save them as `art/<iso>/1.webp` to `5.webp` (1024 by 1536, no frame or text, Common to Legendary), add the five places in `art/build_covers.py` and `PACKS`, and run it. It makes the stamps, the cover, the map in squares and the row. A missing painting borrows the first. Do not run `build_country.py` for that country again. The places can be answers to its questions, so ask the "name a place" question first.

## Questions for the other four games

One row in `public.game_sets` is one set of one game for one country: `parts` (what players see) and `answers` (never sent). Load them straight into the database, never through this repository. Players get one set a day, so every new row is another day of play.

- **Pinpoint:** five sights as a wish ("Bow to the deer in Nara"), each with latitude and longitude. Outlines come from `python3 art/build_maps.py` (Natural Earth's India view, so India has its official border).
- **Where in the World?:** five paintings per set, `public/art/expedition/<iso>-1.webp` to `-5.webp`, cut by `art/build_expedition.py` from `art/<iso>/`. The picture must show no text. Needs five painted places: Japan, India, Italy, Brazil, Mexico and Egypt have them.
- **Local Table:** a dish, one line about it, five things of which exactly two belong. The other three must be wrong in every household's version.
- **Time Traveller:** five moments well apart in time, with dates nobody disputes.

## Audits

- **28 December 2026:** all 186 questions and 39 game sets read through. 2,960 missing but valid answers added; nine ingredients that some kitchens do use swapped out; seven questions that gave away an answer reworded; the first trial's two sets retired; no day in the schedule repeated until 18 January 2027.
- Before a set goes live, check: is any wrong option right in somebody's kitchen, does the question say its own answer, is one thing listed twice under two names, and would a local's first ten answers all be accepted?
- **28 December 2026, 46 more countries:** 230 Rare Finds questions and 213 game sets loaded privately, with places checked against map data (each pin inside its country), dish names and lines checked for giving themselves away, and every set played through by a script. Written with AI and not yet read by local experts. The owner's Month 1 pack was used for ideas, examples and pins; its picture questions, outline puzzles, language questions and stories wait until there are paintings or a game for them.

## Countries without a painting

A country can open before it has paintings. Add it to `art/atlas.json` and `art/boxes.json`, then run `art/build_atlas.py <geojson of countries> <geojson of provinces> <relief image> <ISO>` with `PYTHONPATH=art`. It engraves a map for the stamp, cover, passport and row, and Pinpoint uses `src/games/maps/<ISO>.json` from `art/build_maps.py`. Add the row to `src/lib/atlas.ts`. When paintings arrive, save them as `art/<iso>/1.webp` to `5.webp`, name the places in `art/places.json` and `PLACES` in `src/lib/atlas.ts`, run `art/build_painted.py`, trace the first one in `ROUGH` of `art/build_landmarks.py`, run `build_thumbs.py`, and give the landmark a place in `PAINTED` in `Globe.tsx`. One painting is enough to begin. With five, add the country to the list in `build_expedition.py` and load a `where` set.

Switch on questions (`review_status`, `approved`) only after the site that knows the country is live.
