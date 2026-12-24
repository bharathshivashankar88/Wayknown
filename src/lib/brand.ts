/** The name appears here and in index.html only, so it can change in one minute. */
export const BRAND = 'roamly';
/** What the game is for, in one line. Shown above the country on Home and at the finish. */
export const PROMISE = 'Know the world, one country at a time.';
export const TAGLINE = 'How far can you roam?';
/** The profile page and saving with Google. */
export const ACCOUNTS = true;
/** ?demo: the app filled with sample players, for showing it around. Nothing reaches the server. */
export const DEMO = new URLSearchParams(location.search).has('demo');
/** The address on postcards and shared links: always where the game really runs. */
export const LINK = `${location.origin}${import.meta.env.BASE_URL}`;
export const LINK_TEXT = DEMO ? 'Sample picture' : LINK.replace(/^https?:\/\//, '').replace(/\/$/, '');
