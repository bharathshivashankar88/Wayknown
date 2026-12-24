import { Stamp } from '../components/Stamp';
import { Page, Rule } from '../components/ui';
import type { PassportStamp } from '../lib/api';
import { COMING_SOON, countryArt } from '../lib/countries';

/** Every stamp collected, then the countries on their way. */
export function Passport({ passport }: { passport: PassportStamp[] }) {
  return (
    <Page tab="Passport">
      <Rule as="h1" className="mb-4 text-[25px]">
        Your passport
      </Rule>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-5 min-[860px]:grid-cols-3 min-[860px]:gap-8">
        {passport.map((p) => {
          const art = countryArt(p.country_iso);
          return art ? (
            <li key={p.country_iso} className="text-center">
              <Stamp art={art} parts={p.parts} className="w-full" />
              <p className="mt-1.5 text-[17px] font-bold">
                {art.name} {p.score}/{art.parts.length}
              </p>
            </li>
          ) : null;
        })}
        {COMING_SOON.map((c) => (
          <li key={c.name} className="text-center">
            <div className="flex aspect-[516/492] items-center">
              <img src={c.src} alt="" loading="lazy" className="w-full faded" />
            </div>
            <p className="mt-1.5 text-[17px] font-semibold text-navy-soft">{c.name}, coming soon</p>
          </li>
        ))}
      </ul>
      {passport.length === 0 && <p className="mt-6 text-center text-[17px] text-navy-soft">Finish today’s five questions to earn your first stamp.</p>}
    </Page>
  );
}
