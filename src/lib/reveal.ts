import type { ImageSourcePropType } from 'react-native';

import type { DigFind } from './dig';

/** The five stages a country scene lights up through, darkest first. */
export const STAGES = [
  { name: 'Newcomer', light: 0, deep: 0, maxShare: 1 },
  { name: 'Tourist', light: 0, deep: 0, maxShare: 1, minFinds: 2 },
  { name: 'Explorer', light: 10, deep: 2, maxShare: 0.2 },
  { name: 'Insider', light: 20, deep: 2, maxShare: 0.05 },
  { name: 'Wayfinder', light: 35, deep: 3, maxShare: 0.01 },
] as const;

export type StageIndex = 0 | 1 | 2 | 3 | 4;

/** One image per stage. Countries without art fall back to a dark sky. */
const SCENES: Record<string, ImageSourcePropType[]> = {
  JP: [
    require('../../assets/reveal/jp/0.jpg'),
    require('../../assets/reveal/jp/1.jpg'),
    require('../../assets/reveal/jp/2.jpg'),
    require('../../assets/reveal/jp/3.jpg'),
    require('../../assets/reveal/jp/4.jpg'),
  ],
};

export const sceneFor = (iso?: string | null) => (iso ? SCENES[iso] : undefined);

export const lightOf = (finds: DigFind[]) => Math.round(finds.reduce((s, f) => s + Number(f.points), 0) * 10) / 10;

/**
 * Stage reached: enough total light (rarer answers give more), plus enough
 * deep answers, so common answers alone top out at Explorer.
 */
export function stageOf(finds: DigFind[]): StageIndex {
  const light = lightOf(finds);
  let stage: StageIndex = 0;
  STAGES.forEach((s, i) => {
    const deep = finds.filter((f) => Number(f.share) <= s.maxShare).length;
    const enoughFinds = 'minFinds' in s ? finds.length >= s.minFinds : true;
    if (i > 0 && light >= s.light && deep >= s.deep && enoughFinds) stage = i as StageIndex;
  });
  return stage;
}

/** What the next stage still needs, in plain words. */
export function nextStep(finds: DigFind[]): string | null {
  const stage = stageOf(finds);
  if (stage === 4) return null;
  const next = STAGES[stage + 1];
  const light = lightOf(finds);
  if ('minFinds' in next) return `${Math.max(0, next.minFinds - finds.length)} more to light ${next.name}`;
  const deep = finds.filter((f) => Number(f.share) <= next.maxShare).length;
  const parts: string[] = [];
  if (light < next.light) parts.push(`${Math.ceil(next.light - light)} more light`);
  if (deep < next.deep) parts.push(`${next.deep - deep} rarer answer${next.deep - deep > 1 ? 's' : ''}`);
  return `${parts.join(' and ')} to reach ${next.name}`;
}

/** Share text: how far the scene lit up, no answers revealed. */
export function revealShareText(finds: DigFind[], countryName: string, playDate: string): string {
  const stage = stageOf(finds);
  const date = new Date(playDate + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const bar = STAGES.map((_, i) => (i <= stage ? '🌕' : '🌑')).join('');
  return [
    `Wayknown · Light up ${countryName} · ${date}`,
    `${bar} ${STAGES[stage].name}`,
    `${finds.length} answers · ${lightOf(finds)} light`,
    'How well do you know the world?',
  ].join('\n');
}
