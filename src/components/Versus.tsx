import type { Dare } from '../lib/api';
import { Squares } from './Squares';
import { Face } from './Traveller';

/** Two travellers, the same five questions. */
export function Versus({ dare, points, stamps, crest }: { dare: Dare; points: number; stamps: (number | null)[]; /** the player's own; without it no faces are shown */ crest?: string }) {
  const gap = points - dare.points;
  return (
    <section aria-label={`You and ${dare.name}`} className="versus">
      <h3 className="font-serif text-[24px] leading-tight font-bold text-balance">{gap > 0 ? `You beat ${dare.name}!` : gap === 0 ? `Level with ${dare.name}` : `${dare.name} wins by ${-gap}`}</h3>
      <div className="versus-pair">
        {[
          { who: 'You', face: { crest: crest ?? '' }, points, stamps },
          { who: dare.name, face: dare, points: dare.points, stamps: dare.stamps },
        ].map((t) => (
          <div key={t.who}>
            {crest && <Face who={t.face} className="mx-auto w-16" />}
            <p className="mt-1 text-[15px] leading-tight font-semibold">{t.who}</p>
            <p className="font-serif text-[30px] leading-tight font-bold">{t.points}</p>
            <Squares stamps={t.stamps} />
          </div>
        ))}
      </div>
    </section>
  );
}
