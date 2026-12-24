# Design

The owner's six mockups (24 Dec 2026) are the reference: home, question, correct, explored, passport, share. Match them; don't reinvent them.

**The feeling:** a warm, well-printed postage stamp on clean white paper. Calm, generous, one thing to do per screen.

- **The stamp is the hero.** It starts as an engraving and takes on colour, one part per right answer (`components/Stamp.tsx`). It never shrinks below the largest size the screen allows.
- **Small stamps** show the five destinations: colour when unlocked, outline when not, amber frame for where you are.
- **The route** starts at the first stop; each right answer moves one stop on.
- **One red button per screen.** Second choices are outlined; third choices are teal text links.
- **Colours** are tokens in `src/index.css`. Navy text on warm white, red for action, amber for "now", teal for links.
- **Type:** Figtree for everything, Outfit for the logo, Bitter for the country on the postcard. No all-caps labels except the country name on the postcard.
- **Motion** only answers the player: a part gains colour, a small stamp pops, a wrong answer nudges the box. All of it respects reduced motion.
- **Words:** short and warm. "Correct! Destination unlocked." "Not on our list. One more try."

**Sizes:** play must fit without scrolling at 390×844, 375×667 and 360×740. From 860 px wide the stamp stands beside the questions.

**Honesty:** never show a stamp in colour that the player hasn't earned. Countries without questions are faded and say "coming soon".
