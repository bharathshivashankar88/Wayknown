import { useState } from 'react';

import { INKS, LEVELS, type CountryArt } from '../lib/countries';
import { talesOf } from '../lib/tales';

const show = () => document.getElementById('tales')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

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
              {played ? <p className="mt-3">Five new questions come at midnight in India.</p> : <a href="#/today" className="mt-5 inline-flex min-h-14 items-center rounded-xl bg-page px-8 text-[19px] font-bold text-navy hover:bg-stamp">
                {`Explore ${art.name}`}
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
