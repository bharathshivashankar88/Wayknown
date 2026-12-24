export const COLUMNS = 4;
export const ROWS = 5;
/** The squares each question opens: its own row, from the bottom of the map up. */
export const squaresOf = (round: number) => Array.from({ length: COLUMNS }, (_, i) => (ROWS - round) * COLUMNS + i);
