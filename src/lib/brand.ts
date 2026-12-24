/** The name appears here and in index.html only, so it can change in one minute. */
export const BRAND = 'roamly';
export const TAGLINE = 'How far can you roam?';
/** The address on postcards and shared links: always where the game really runs. */
export const LINK = `${location.origin}${import.meta.env.BASE_URL}`;
export const LINK_TEXT = LINK.replace(/^https?:\/\//, '').replace(/\/$/, '');
