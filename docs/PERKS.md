# Perks

Offers from independent travel businesses, unlocked by stamps. **There are no partners yet.** The screens exist only in the sample version (`?demo`), where every offer is marked as an example. Never show an example offer to a real player.

## What it must stay

- The daily game is free, and points can't be bought, spent or turned into money. A stamp opens a perk; it isn't used up.
- A sponsor never changes a question, an answer, a score or a stamp. A sponsored place is labelled as sponsored.
- A perk appears after the joy of the result, never before a question.

## Before the first real perk

1. People come back: at least 25% of new players play again a week later, over a few hundred players. Without that there is nothing to offer a business.
2. Five signed partners, in one region of India, with written terms: the discount, dates, limits, how a code is checked, who answers a complaint, and what happens when they stop.
3. The rule for unlocking lives on the server, like the rest of the game.

## How it would work on the server (not built)

- `perks`: partner, terms, dates, how many are left, and the stamp that opens it.
- `claim_perk(id)`: checks the player's stamps, saves the claim and returns a single-use code. Needs a saved passport, so one person can't claim on ten anonymous players.
- A page for the partner to mark a code as used. That count, not clicks, is what a partner pays for.
- Rare stamps can be looked up or passed around. Limits per perk keep the cost of that small, and the partner knows the most it can cost them.

## What to measure

Players who return the next day and the next week, dares sent and played, new players from a dare, perks saved, codes used.
