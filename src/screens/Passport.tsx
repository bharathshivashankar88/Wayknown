import { useEffect, useState } from 'react';

import { Count } from '../components/Board';
import { Page, Rule, Switch, TextLink } from '../components/ui';
import { getAccount, type PassportCountry } from '../lib/api';
import { ACCOUNTS } from '../lib/brand';
import { COMING_SOON, LEVELS, playable } from '../lib/countries';
import { Been } from './Been';

/** Two sides of a traveller: what you know (stamps) and where you've been. */
export function Passport({ passport, been }: { passport: PassportCountry[]; been: boolean }) {
  const [unsaved, setUnsaved] = useState(false);
  useEffect(() => {
    if (!ACCOUNTS) return;
    getAccount()
      .then((a) => setUnsaved(!a.saved && !a.shared))
      .catch(() => {});
  }, []);
  return (
    <Page tab="Passport">
      <Rule as="h1" className="mb-4 font-serif text-[27px]">
        Your passport
      </Rule>
      <Switch
        options={[
          { href: '#/passport', name: 'Stamps earned', on: !been },
          { href: '#/passport/been', name: 'Been there', on: been },
        ]}
      />
      {unsaved && (
        <TextLink href="#/profile" className="-mt-3 mb-2">
          Only on this device. Save your passport
        </TextLink>
      )}
      {been ? <Been /> : <Stamps passport={passport} />}
    </Page>
  );
}

function Stamps({ passport }: { passport: PassportCountry[] }) {
  return (
    <div className="mx-auto w-full max-w-[760px]">
      {playable.map(({ iso, art }) => {
        const p = passport.find((x) => x.country_iso === iso);
        const held = p?.stamps ?? [0, 0, 0, 0, 0];
        return (
          <section key={iso} aria-labelledby={`c-${iso}`} className="mb-9">
            <div className="mb-2.5 flex items-baseline justify-between">
              <h2 id={`c-${iso}`} className="font-serif text-[24px] font-bold">
                {art.name}
              </h2>
              <p className="text-[16px] text-navy-soft">
                {held.filter(Boolean).length} of 5 stamps{p ? `, best ${p.points} points` : ''}
              </p>
            </div>
            <ul className="grid grid-cols-5 gap-2 min-[860px]:gap-5">
              {art.stamps.map((s, i) => (
                <li key={s.name} className="text-center">
                  <div className="relative">
                    <img
                      src={s.src}
                      alt={`${s.name}, ${held[i] ? `you have ${held[i]}` : 'not earned yet'}`}
                      className={`w-full ${held[i] ? 'drop-shadow-[0_3px_4px_rgba(70,45,10,0.3)]' : 'unearned'}`}
                      style={{ aspectRatio: '560 / 1130' }}
                    />
                    <Count n={held[i]} />
                  </div>
                  <p className="mt-1.5 text-[12px] font-bold min-[860px]:text-[16px]" style={{ color: LEVELS[i].colour }}>
                    {LEVELS[i].name}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <h2 className="mb-2.5 font-serif text-[24px] font-bold">Coming soon</h2>
      <ul className="grid grid-cols-2 items-center gap-3 min-[860px]:grid-cols-3 min-[860px]:gap-6">
        {COMING_SOON.map((c) => (
          <li key={c.name}>
            <img src={c.src} alt={c.name} loading="lazy" className="faded w-full" />
          </li>
        ))}
      </ul>
    </div>
  );
}
