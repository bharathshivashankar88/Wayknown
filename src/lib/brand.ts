/** The name appears here and in index.html only, so it can change in one minute. */
export const BRAND = 'roamly';
export const TAGLINE = 'How far can you roam?';
/** ?demo: the app filled with sample players, for showing it around. Nothing reaches the server. */
export const DEMO = new URLSearchParams(location.search).has('demo');
/** The address on postcards and shared links: always where the game really runs. */
export const LINK = `${location.origin}${import.meta.env.BASE_URL}`;
export const LINK_TEXT = DEMO ? 'Sample picture' : LINK.replace(/^https?:\/\//, '').replace(/\/$/, '');
