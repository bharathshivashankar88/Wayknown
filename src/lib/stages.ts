/**
 * The six levels, set only by how many of the 24 map pieces are open.
 * The server awards the final level by the same thresholds (private.stage_of).
 */
export const STAGES = [
  { name: 'Newcomer', pieces: 1 },
  { name: 'Tourist', pieces: 5 },
  { name: 'Explorer', pieces: 9 },
  { name: 'Insider', pieces: 13 },
  { name: 'Local', pieces: 18 },
  { name: 'Wayfinder', pieces: 24 },
] as const;

export const TOP = STAGES.length - 1;

export function stageOf(pieces: number): number {
  let stage = 0;
  STAGES.forEach((s, i) => {
    if (pieces >= s.pieces) stage = i;
  });
  return stage;
}

const plural = (n: number) => `${n} more piece${n === 1 ? '' : 's'}`;

/** What the next level still needs, in plain words. */
export function nextStep(pieces: number): string {
  if (pieces === 0) return 'Name one to open the first piece';
  const next = STAGES[stageOf(pieces) + 1];
  return next ? `${plural(next.pieces - pieces)} to ${next.name}` : 'The whole map is open';
}
