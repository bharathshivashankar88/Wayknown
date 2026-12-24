import { useEffect, useState } from 'react';

import { Button, Page, Rule, Switch, TextLink } from '../components/ui';
import { exploredBy, getDayResult, stampsOf, type Daily, type DayResult } from '../lib/api';
import { BRAND, LINK, TAGLINE } from '../lib/brand';
import { countryArt, LEVELS } from '../lib/countries';
import { drawPostcard, drawStamp } from '../lib/postcard';
import { describe, markSeen } from '../lib/result';

export type ShareView = 'stamp' | 'map' | 'last';

/** The stamp comes first; the whole map is there for those who want it. `last` is the final result of an earlier day. */
export function Share({ daily, view }: { daily: Daily; view: ShareView }) {
  const [card, setCard] = useState<{ blob: Blob; url: string } | null>(null);
  const [result, setResult] = useState<DayResult | null>(null);
  const [note, setNote] = useState('');
  const run = daily.run;
  const art = countryArt(result?.country_iso ?? daily.country_iso)!;
  const key = run ? JSON.stringify({ explored: exploredBy(run), counts: stampsOf(run), points: run.points }) : '';

  useEffect(() => {
    let url = '';
    let gone = false;
    const draw = async () => {
      if (view === 'map') return drawPostcard(countryArt(daily.country_iso)!, JSON.parse(key));
      const r = await getDayResult(view === 'stamp');
      if (!r) throw new Error('no result');
      if (r.final) markSeen(r);
      if (!gone) setResult(r);
      return drawStamp(countryArt(r.country_iso)!, r, view === 'stamp' && key ? JSON.parse(key).explored : undefined);
    };
    draw()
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
  }, [view, key, daily.country_iso]);

  const said = result && describe(result);
  const line = said
    ? `${result.stamp ? `I earned the ${LEVELS[result.stamp - 1].name} ${art.name} stamp. ` : `${art.name}: `}${said.big} ${said.small}, ${result.points} points.`
    : `${art.name} ${run?.score}/${daily.questions}, ${run?.points} points.`;

  async function share() {
    if (!card) return;
    const file = new File([card.blob], `${BRAND}-${art.name.toLowerCase()}${view === 'map' ? '' : '-stamp'}.png`, { type: 'image/png' });
    const text = `${line} ${TAGLINE} ${LINK}`;
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return; // they closed the share menu
      }
    }
    const a = document.createElement('a');
    a.href = card.url;
    a.download = file.name;
    a.click();
    setNote('Picture saved. Post it anywhere.');
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(LINK);
      setNote('Link copied.');
    } catch {
      setNote(LINK);
    }
  }

  return (
    <Page>
      <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col gap-3">
        <Rule as="h1" className="font-serif text-[23px] italic">
          {view === 'last' && result ? `Result for ${new Date(`${result.date}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : view === 'map' ? 'Your map' : 'Your stamp'}
        </Rule>
        {view !== 'last' && (
          <Switch
            options={[
              { href: '#/share', name: 'My stamp', on: view === 'stamp' },
              { href: '#/share/map', name: 'My map', on: view === 'map' },
            ]}
          />
        )}
        <div className="mx-auto aspect-[4/5] w-[min(100%,calc(48dvh*0.8))]">
          {card && <img src={card.url} alt={`${view === 'map' ? 'Map' : 'Stamp'}: ${line}`} className="size-full" />}
        </div>
        <Button onClick={share} disabled={!card}>
          {view === 'map' ? 'Share my map' : 'Share my stamp'}
        </Button>
        <Button outline onClick={copy}>
          Copy link
        </Button>
        {view === 'stamp' && <p className="text-center text-[15px] text-navy-soft">Your rank can still move today. The final postmark arrives tomorrow.</p>}
        <p role="status" className="min-h-6 text-center text-[16px] font-semibold text-teal">
          {note}
        </p>
        <TextLink href="#/">Back to home</TextLink>
      </div>
    </Page>
  );
}
