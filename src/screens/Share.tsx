import { useEffect, useState } from 'react';

import { Squares } from '../components/Squares';
import { Page } from '../components/ui';
import { at, exploredBy, getDayResult, getPackResult, makeDare, stampsInOrder, stampsOf, type Daily, type DayResult } from '../lib/api';
import { BRAND, DEMO, LINK } from '../lib/brand';
import { countryArt, INKS, LEVELS } from '../lib/countries';
import { dareLink, flagEmoji, squares } from '../lib/dare';
import { drawPostcard, drawStamp } from '../lib/postcard';
import { describe, markSeen } from '../lib/result';

export type ShareView = 'postcard' | 'stamp' | 'last';

/** The postcard comes first; the stamp alone is there for those who want it. `last` is the final result of an earlier day. */
export function Share({ daily, view }: { daily: Daily; view: ShareView }) {
  const [card, setCard] = useState<{ blob: Blob; url: string } | null>(null);
  const [result, setResult] = useState<DayResult | null>(null);
  const [note, setNote] = useState('');
  const { run, pack, country_iso: iso } = daily;
  const art = countryArt(result?.country_iso ?? iso)!;
  const key = run ? JSON.stringify({ explored: exploredBy(run), counts: stampsOf(run), points: run.points }) : '';

  useEffect(() => {
    let url = '';
    let gone = false;
    const draw = async () => {
      const r = pack ? await getPackResult(iso) : await getDayResult(view !== 'last');
      if (!r) throw new Error('no result');
      if (r.final) markSeen(r);
      if (!gone) setResult(r);
      if (view === 'postcard') return drawPostcard(countryArt(iso)!, JSON.parse(key), r);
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
  }, [view, key, iso, pack]);

  // the link leads a friend to the same questions, with this score to beat
  const [link, setLink] = useState(LINK);
  const id = view === 'last' ? undefined : run?.id;
  useEffect(() => {
    if (id) makeDare(id).then((code) => setLink(dareLink(code))).catch(() => {});
  }, [id]);

  const said = view !== 'postcard' && result && describe(result);
  const line = `${DEMO ? 'Sample: ' : ''}${said
    ? `${result.stamp ? `I earned the ${LEVELS[result.stamp - 1].name} ${art.name} stamp. ` : `${art.name}: `}${said.big} ${said.small}, ${result.points} points.`
    : `${art.name} ${run?.score}/${daily.questions}, ${run?.points} points.`}`;

  // short enough for any chat, and it gives no answers away
  const text =
    view !== 'last' && run
      ? `${DEMO ? 'Sample: ' : ''}${BRAND} ${flagEmoji(iso)} ${daily.country}, ${run.points} points\n${squares(stampsInOrder(run))}\nCan you beat me? ${link}`
      : `${line} ${link}`;

  async function share() {
    if (!card) return;
    const file = new File([card.blob], `${BRAND}-${art.name.toLowerCase()}-${view === 'postcard' ? 'postcard' : 'stamp'}.png`, { type: 'image/png' });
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
      await navigator.clipboard.writeText(text);
      setNote('Copied. Paste it in any chat.');
    } catch {
      setNote(link);
    }
  }

  const level = view === 'postcard' ? 0 : (result?.stamp ?? 0);
  const title =
    view === 'postcard'
      ? `Who can beat ${run?.points} in ${art.name}?`
      : view === 'last' && result
        ? `Final result, ${new Date(`${result.date}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`
        : level
          ? `Your ${LEVELS[level - 1].name} stamp`
          : 'Your stamp';

  return (
    <Page className="on-ink">
      <div aria-hidden="true" className="wrapping" style={{ ['--ink' as string]: level ? INKS[level - 1] : '#102b40', ['--paper' as string]: `url(${art.stamps[level ? level - 1 : 1].paper})` }} />
      <div className="share">
        <div className="share-card">{card && <img key={card.url} src={card.url} alt={`${view === 'postcard' ? 'Postcard' : 'Stamp'}: ${line}`} className="lands size-full" />}</div>
        <div className="flex w-full max-w-[400px] flex-col gap-3 text-center">
          <h1 className="font-serif text-[clamp(25px,7vw,40px)] leading-tight font-bold text-balance">{title}</h1>
          {view === 'postcard' && run && (
            <p className="-mt-1 text-[16px]">
              <Squares stamps={stampsInOrder(run)} className="mb-2 text-[24px]" />
              Your friend gets the same five questions. No answers given away.
            </p>
          )}
          {view === 'postcard' && result && !result.chosen && (
            <a href="#/profile" className="-my-1 flex min-h-11 items-center justify-center text-[16px] font-semibold underline underline-offset-4">
              Friends will see “{result.name}”. Use your own name
            </a>
          )}
          {view === 'stamp' && <p className="-mt-1 text-[15px] min-[860px]:mb-3 min-[860px]:text-[17px]">{pack ? 'Your rank can still move as more people play.' : 'Your rank can still move. The final postmark comes tomorrow.'}</p>}
          <button type="button" onClick={share} disabled={!card} className="min-h-14 rounded-xl bg-page text-[19px] font-bold text-navy hover:bg-stamp disabled:opacity-60">
            {view === 'postcard' ? 'Send to a friend' : 'Share my stamp'}
          </button>
          {view !== 'last' && (
            <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className="flex min-h-12 items-center justify-center rounded-xl border-2 border-page/70 text-[18px] font-bold">
              Dare on WhatsApp
            </a>
          )}
          <div className="flex flex-wrap justify-center gap-x-7 text-[16px] font-semibold">
            <button type="button" onClick={copy} className="min-h-11 underline underline-offset-4">
              Copy
            </button>
            {view !== 'last' && (
              <a href={view === 'stamp' ? at(daily, 'share') : `${at(daily, 'share')}/stamp`} className="flex min-h-11 items-center underline underline-offset-4">
                {view === 'stamp' ? 'See my postcard' : 'See my stamp'}
              </a>
            )}
            <a href="#/" className="flex min-h-11 items-center underline underline-offset-4">
              Home
            </a>
          </div>
          <p role="status" className="min-h-6 text-[16px] font-semibold">
            {note}
          </p>
        </div>
      </div>
    </Page>
  );
}
