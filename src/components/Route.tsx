import type { Run } from '../lib/api';
import { INKS } from '../lib/countries';

/** Five stops and a small plane: where you are in the game, and what each stop brought. */
export function Route({ run, round, total }: { run: Run | null; round: number; total: number }) {
  const part = (i: number) => `${(i / (total - 1)) * 100}%`;
  return (
    <div role="img" aria-label={`Question ${round} of ${total}`} className="route">
      <span className="route-line" />
      <span className="route-line flown" style={{ clipPath: `inset(-2px ${100 - ((round - 1) / (total - 1)) * 100}% -2px 0)` }} />
      {Array.from({ length: total }, (_, i) => {
        const q = run?.questions[i];
        const state = !q?.done ? 'ahead' : q.stamp ? 'won' : 'lost';
        return (
          <span key={i} className={`stop ${state} ${i + 1 === round ? 'here' : ''}`} style={{ left: part(i), ['--ink' as string]: q?.stamp ? INKS[q.stamp - 1] : undefined }}>
            <span key={state}>{state === 'won' ? q!.points : state === 'lost' ? '×' : i + 1}</span>
          </span>
        );
      })}
      <span className="plane" style={{ left: part(round - 1) }}>
        <svg key={round} viewBox="0 0 24 24" className={round > 1 ? 'hop' : ''}>
          <path d="M23 12c0-1-1.2-1.7-2.7-1.7h-5L9.800 2.500H7.300l2.700 7.800H5.300L3.300 7.800H1.500L2.700 12l-1.200 4.200h1.800l2-2.500H10l-2.700 7.800h2.500l5.500-7.800h5c1.500 0 2.700-.7 2.700-1.700z" />
        </svg>
      </span>
    </div>
  );
}
