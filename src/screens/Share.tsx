import { useEffect, useState } from 'react';

import { Button, Page, Rule, TextLink } from '../components/ui';
import { exploredBy, stampsOf, type Daily } from '../lib/api';
import { BRAND, LINK, TAGLINE } from '../lib/brand';
import { countryArt } from '../lib/countries';
import { drawPostcard } from '../lib/postcard';

export function Share({ daily }: { daily: Daily }) {
  const [card, setCard] = useState<{ blob: Blob; url: string } | null>(null);
  const [note, setNote] = useState('');
  const art = countryArt(daily.country_iso)!;
  const run = daily.run!;
  const key = JSON.stringify({ explored: exploredBy(run), counts: stampsOf(run), points: run.points });

  useEffect(() => {
    let url = '';
    let gone = false;
    drawPostcard(art, JSON.parse(key))
      .then((blob) => {
        if (gone) return;
        url = URL.createObjectURL(blob);
        setCard({ blob, url });
      })
      .catch(() => setNote('The postcard couldn’t be made. Reload to try again.'));
    return () => {
      gone = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [art, key]);

  async function share() {
    if (!card) return;
    const file = new File([card.blob], `${BRAND}-${art.name.toLowerCase()}.png`, { type: 'image/png' });
    const text = `${art.name} ${run.score}/${daily.questions}, ${run.points} points. ${TAGLINE} ${LINK}`;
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
    setNote('Postcard saved. Post it anywhere.');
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
          Share your journey
        </Rule>
        <div className="mx-auto aspect-[4/5] w-[min(100%,calc(56dvh*0.8))]">
          {card && <img src={card.url} alt={`Postcard: ${art.name} ${run.score} of ${daily.questions}, ${run.points} points. ${TAGLINE}`} className="size-full" />}
        </div>
        <Button onClick={share} disabled={!card}>
          Share postcard
        </Button>
        <Button outline onClick={copy}>
          Copy link
        </Button>
        <p role="status" className="min-h-6 text-center text-[16px] font-semibold text-teal">
          {note}
        </p>
        <TextLink href="#/">Back to home</TextLink>
      </div>
    </Page>
  );
}
