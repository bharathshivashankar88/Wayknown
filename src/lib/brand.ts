/** The name appears here and in index.html only, so it can change in one minute. */
export const BRAND = 'roamly';
/** What the game is for, in one line. Shown above the country on Home and at the finish. */
export const PROMISE = 'Know the world, one country at a time.';
export const TAGLINE = 'How far can you roam?';
/** Profile and saving with Google. Turn on once migration 20261224200000_accounts_security.sql is applied. */
export const ACCOUNTS = false;
/** The address on postcards and shared links: always where the game really runs. */
export const LINK = `${location.origin}${import.meta.env.BASE_URL}`;
export const LINK_TEXT = LINK.replace(/^https?:\/\//, '').replace(/\/$/, '');
