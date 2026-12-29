import { useEffect, useState } from 'react';

import { Page } from '../components/ui';
import { homeOf, land, nameOf, open, wayScore } from '../games/games';
import { getAccount, type Explore } from '../lib/api';
import { BRAND, DEMO, LINK } from '../lib/brand';
import { flagEmoji } from '../lib/dare';
import { drawScore } from '../lib/scorecard';
import { sendPicture } from '../lib/send';

/** The picture for WhatsApp and Instagram: a country's Way Score and how each of its games went. */
export function Score({ iso, all }: { iso: string; all: Explore }) {
  const { country, games: every } = land(all, iso)!;
  const games = open(every);
  const [card, setCard] = useState<{ blob: Blob; url: string } | null>(null);
  const [note, setNote] = useState('');
  const key = JSON.stringify(games);

  useEffect(() => {
    let url = '';
    let gone = false;
    getAccount()
      .then((a) => (a.chosen ? a.name : ''))
      .catch(() => '')
      .then((name) => drawScore(iso, JSON.parse(key), name))
      .then((blob) => {
        if (gone) return;
        url = URL.createObjectURL(blob);
        setCard({ blob, url });
      })
      .catch(() => !gone && setNote('The picture couldn’t be made. Reload to try again.'));
    return () => {
      gone = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [iso, key]);

  const text = [
    `${DEMO ? 'Sample: ' : ''}${BRAND}. ${country} ${flagEmoji(iso)}`,
    `My Way Score: ${wayScore(games)}%`,
    ...games.filter((g) => g.ever).map((g) => `${nameOf(g.game).replace('?', '')}: ${g.best}%`),
    '',
    'Can you beat me?',
    `${LINK}${DEMO ? '?demo' : ''}#/c/${iso}`,
  ].join('\n');
  const left = games.filter((g) => !g.ever).length;

  return (
    <Page>
      <div className="share">
        <div className="share-card">{card && <img key={card.url} src={card.url} alt={`${country}, Way Score ${wayScore(games)}%`} className="lands size-full" />}</div>
        <div className="flex w-full max-w-[400px] flex-col gap-3 text-center">
          <h1 className="font-serif text-[clamp(25px,7vw,40px)] leading-tight font-bold text-balance">Who knows {country} better?</h1>
          <p className="-mt-1 text-[16px]">{left ? `${left === 1 ? 'One game is' : `${left} games are`} still to play. Each one can only lift your score.` : 'Your best in every game, averaged.'}</p>
          <button type="button" onClick={async () => card && setNote(await sendPicture(card, `${country} score`, text))} disabled={!card} className="min-h-14 rounded-xl bg-red text-[19px] font-bold text-page hover:bg-red-deep disabled:opacity-60">
            Share my score
          </button>
          <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className="flex min-h-12 items-center justify-center rounded-xl border-2 border-red text-[18px] font-bold text-red hover:bg-red/5">
            Send as a message
          </a>
          <a href={homeOf(iso, all)} className="flex min-h-11 items-center justify-center text-[16px] font-semibold text-red underline underline-offset-4">
            Back to {country}
          </a>
          <p role="status" className="min-h-6 text-[16px] font-semibold">
            {note}
          </p>
        </div>
      </div>
    </Page>
  );
}
