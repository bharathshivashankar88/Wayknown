import type { Find } from './game';

/**
 * The exploration ladder for a 6-round journey. Each stage needs enough light
 * (rarer answers give more) and enough rare answers, so common answers alone stop
 * at Explorer. Points per answer are the server's, unchanged.
 */
export const STAGES = [
  { name: 'Newcomer', light: 0, deep: 0, maxShare: 1, minFinds: 0 },
  { name: 'Tourist', light: 0, deep: 0, maxShare: 1, minFinds: 3 },
  { name: 'Explorer', light: 15, deep: 2, maxShare: 0.2, minFinds: 0 },
  { name: 'Insider', light: 40, deep: 4, maxShare: 0.05, minFinds: 0 },
  { name: 'Wayfinder', light: 75, deep: 4, maxShare: 0.01, minFinds: 0 },
] as const;

export type StageIndex = 0 | 1 | 2 | 3 | 4;

export const lightOf = (finds: Find[]) => Math.round(finds.reduce((s, f) => s + Number(f.points), 0) * 10) / 10;

const deepCount = (finds: Find[], maxShare: number) => finds.filter((f) => Number(f.share) <= maxShare).length;

function meets(finds: Find[], i: number): boolean {
  const s = STAGES[i];
  return finds.length >= s.minFinds && lightOf(finds) >= s.light && deepCount(finds, s.maxShare) >= s.deep;
}

export function stageOf(finds: Find[]): StageIndex {
  let stage: StageIndex = 0;
  for (let i = 1; i < STAGES.length; i++) if (meets(finds, i)) stage = i as StageIndex;
  return stage;
}

/** How far toward the next stage, 0 to 1. The slowest requirement sets the pace. */
export function towardNext(finds: Find[]): number {
  const stage = stageOf(finds);
  if (stage === 4) return 1;
  const next = STAGES[stage + 1];
  const parts: number[] = [];
  if (next.minFinds) parts.push(finds.length / next.minFinds);
  if (next.light) parts.push(lightOf(finds) / next.light);
  if (next.deep) parts.push(deepCount(finds, next.maxShare) / next.deep);
  return Math.min(1, ...parts);
}

/** What the next stage still needs, in plain words. */
export function nextStep(finds: Find[]): string | null {
  const stage = stageOf(finds);
  if (stage === 4) return null;
  const next = STAGES[stage + 1];
  if (next.minFinds) {
    const n = Math.max(0, next.minFinds - finds.length);
    return `${n} more answer${n === 1 ? '' : 's'} to reach ${next.name}`;
  }
  const parts: string[] = [];
  const light = lightOf(finds);
  if (light < next.light) parts.push(`${Math.ceil(next.light - light)} more light`);
  const deep = next.deep - deepCount(finds, next.maxShare);
  if (deep > 0) parts.push(`${deep} rarer answer${deep > 1 ? 's' : ''}`);
  return `${parts.join(' and ')} to reach ${next.name}`;
}
