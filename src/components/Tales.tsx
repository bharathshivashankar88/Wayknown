import { useState } from 'react';

import { INKS, LEVELS, type CountryArt } from '../lib/countries';
import { talesOf } from '../lib/tales';

const show = () => document.getElementById('tales')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

/** Today's story in one line, on the first screen. */
export function TaleCard({ art, iso, n }: { art: CountryArt; iso: string; n: number }) {
  const tale = talesOf(iso)[n];
  if (!tale) return null;
  return (
    <button type="button" onClick={show} className="flex w-full items-center gap-4 rounded-xl p-2 pr-4 text-left text-page" style={{ backgroundColor: INKS[n], backgroundImage: `url(${art.stamps[n].paper})` }}>
      <img src={art.stamps[n].scene} alt="" className="size-[76px] shrink-0 rounded-lg" />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px]">Today’s story</span>
        <span className="block font-serif text-[20px] leading-tight font-bold">{tale.title}</span>
      </span>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 5v14M6 13l6 6 6-6" />
      </svg>
    </button>
  );
}

/** Every stamp has a story. The painting and the tale on one side, the five stamps to choose from below. */
export function Tales({ art, iso, today, open, played }: { art: CountryArt; iso: string; today: number; open: boolean[]; played: boolean }) {
  const tales = talesOf(iso);
  const [n, setN] = useState(today);
  if (!tales.length) return null;
  const pick = (i: number) => {
    setN(i);
    // on phones the story starts above the stamps, out of sight
    if (document.getElementById('tales')!.getBoundingClientRect().top < -80) show();
  };
  const tale = tales[n];
  const stamp = art.stamps[n];
  const level = LEVELS[n].name;
  return (
    <section id="tales" aria-labelledby="tales-title" className="tales" style={{ ['--ink' as string]: INKS[n], ['--paper' as string]: `url(${stamp.paper})` }}>
      <div className="tale">
        <img key={stamp.tale} src={stamp.tale} alt={`Painting of ${stamp.name}`} loading="lazy" className={`tale-art ${open[n] ? 'tale-in' : 'shut'}`} />
        <div aria-live="polite">
          <h2 id="tales-title" className="font-serif text-[clamp(29px,8vw,50px)] leading-[1.08] font-bold text-balance">
            {tale.title}
          </h2>
          {open[n] ? (
            <div key={n} className="tale-in max-w-[34em] text-[18px] leading-[1.55] min-[860px]:text-[19px]">
              <p className="my-4 font-serif text-[clamp(20px,5.6vw,25px)] leading-[1.35] italic">{tale.opening}</p>
              {tale.text.map((t) => (
                <p key={t} className="mb-3.5">
                  {t}
                </p>
              ))}
              <p className="border-t border-page/40 pt-3 text-[16px]">
                {stamp.name}, {art.name}. {tale.note}
              </p>
            </div>
          ) : (
            <div className="mt-4 max-w-[34em] text-[18px] leading-[1.55]">
              <p>
                This story opens with the {level} stamp of {stamp.name}. {n > 1 ? 'Give an answer few others think of to earn it.' : 'Play to earn it.'}
              </p>
              {played ? <p className="mt-3">Five new questions come at midnight in India.</p> : <a href="#/play" className="mt-5 inline-flex min-h-14 items-center rounded-xl bg-page px-8 text-[19px] font-bold text-navy hover:bg-stamp">
                Play today
              </a>}
            </div>
          )}
        </div>
      </div>
      <p id="tales-pick" className="mt-8 text-[17px] font-semibold">
        Every stamp has a story. You can read {open.filter(Boolean).length} of {tales.length}.
      </p>
      <ul aria-labelledby="tales-pick" className="tale-row">
        {art.stamps.map((s, i) => (
          <li key={s.name}>
            <button type="button" onClick={() => pick(i)} aria-pressed={i === n} aria-label={`${s.name}, ${LEVELS[i].name}${open[i] ? '' : ', not open yet'}`}>
              <img src={s.small} alt="" className={open[i] ? '' : 'shut'} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
