/** The name appears here and in index.html only, so it can change in one minute. */
export const BRAND = 'wayknown'; // as in the logo; in a sentence it is Wayknown
export const TAGLINE = 'Know your way around the world.';
/** ?demo: the app filled with sample players, for showing it around. Nothing reaches the server. */
export const DEMO = new URLSearchParams(location.search).has('demo');
/** The address on postcards and shared links: always where the game really runs. */
export const LINK = `${location.origin}${import.meta.env.BASE_URL}`;
export const LINK_TEXT = DEMO ? 'Sample picture' : LINK.replace(/^https?:\/\//, '').replace(/\/$/, '');
