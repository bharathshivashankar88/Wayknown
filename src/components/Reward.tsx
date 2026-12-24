import { useState } from 'react';

import type { Board, JourneySummary } from '../lib/game';
import { PIECES, type MapArt } from '../lib/maps';
import { shareStamp } from '../lib/share';
import { STAGES, TOP } from '../lib/stages';
import { stampDate } from '../lib/today';
import { PrimaryLink } from './Button';
import { Postmark } from './Postmark';
import { verdict } from './TodayBoard';

type Props = { summary: JourneySummary; art: MapArt; country: string; board: Board | null; practiceUrl: string };

/** The end of a journey: the stamp lands, gets its postmark, and the next one waits in shadow. */
export function Reward({ summary, art, country, board, practiceUrl }: Props) {
  const [sharing, setSharing] = useState<'idle' | 'busy' | 'saved' | 'failed'>('idle');
  const { pieces, stage, practice } = summary;
  const earned = pieces > 0 ? art.stamps[stage] : null;
  const next = pieces === 0 ? 0 : stage < TOP ? stage + 1 : null;
  const v = board && !practice ? verdict(board) : null;

  async function share() {
    if (!earned) return;
    setSharing('busy');
    try {
      setSharing(await shareStamp({ stamp: earned, level: STAGES[stage].name, pieces, country }));
    } catch {
      setSharing('failed');
    }
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-[clamp(10px,2.2dvh,22px)] px-6 pt-2 pb-[max(18px,env(safe-area-inset-bottom))] text-center">
      {earned && (
        <div className="relative">
          <img
            src={earned.src}
            alt={`The ${earned.name} stamp of ${country}`}
            className="stamp-lands h-[min(38dvh,380px)] w-auto drop-shadow-[0_16px_18px_rgba(23,46,60,0.35)]"
            style={{ aspectRatio: '720 / 760' }}
          />
          {!practice && (
            <div className="postmark-lands absolute -right-7 -bottom-5 rounded-full bg-paper/85">
              <Postmark date={stampDate(summary.play_date)} className="size-[92px]" />
            </div>
          )}
        </div>
      )}

      <div>
        <p className="text-[16px] font-semibold text-lagoon-deep">
          {practice ? 'Practice run' : earned ? `You earned the ${earned.name} stamp` : 'No stamp this time'}
        </p>
        <h2 className="display mt-1 text-balance text-[clamp(28px,4.4dvh,38px)] leading-[1.06] text-ink">
          {earned ? `${STAGES[stage].name} in ${country}` : `${country} stayed folded`}
        </h2>
        <p className="mt-2 text-[16px] leading-[1.45] text-ink-soft" aria-live="polite">
          {pieces} of {PIECES} pieces open.{v ? ` ${v.title}.` : ''}
        </p>
      </div>

      {next !== null && (
        <div className="flex items-center gap-3.5 text-left">
          <img src={art.stamps[next].small} alt="" className="stamp-shadow h-[60px] w-auto -rotate-3" />
          <p className="max-w-[24ch] text-[15px] leading-[1.4] text-ink">
            {STAGES[next].pieces - pieces} more {STAGES[next].pieces - pieces === 1 ? 'piece earns' : 'pieces earn'} the{' '}
            <strong className="font-bold">{art.stamps[next].name}</strong> stamp
          </p>
        </div>
      )}

      <div className="flex w-full max-w-[400px] flex-col gap-1">
        {practice || !earned ? (
          <PrimaryLink href={practiceUrl}>Practice again</PrimaryLink>
        ) : (
          <button
            type="button"
            onClick={share}
            disabled={sharing === 'busy'}
            className="min-h-14 rounded-full bg-coral text-[19px] font-bold text-white shadow-[0_4px_0_var(--color-coral-deep)] transition-transform duration-100 active:translate-y-[3px] active:shadow-[0_1px_0_var(--color-coral-deep)]"
          >
            {sharing === 'busy' ? 'Making your card…' : 'Share my stamp'}
          </button>
        )}
        <p role="status" className="text-[14px] text-ink-soft empty:hidden">
          {sharing === 'saved' ? 'Card saved. Post it anywhere.' : sharing === 'failed' ? 'The card couldn’t be made. Try again.' : ''}
        </p>
        <div className="mt-1 flex justify-center gap-6">
          <a href="#/" className="flex min-h-11 items-center text-[16px] font-semibold text-lagoon-deep">
            Today’s ranking
          </a>
          {!practice && earned && (
            <a href={practiceUrl} className="flex min-h-11 items-center text-[16px] font-semibold text-lagoon-deep">
              Practice
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
