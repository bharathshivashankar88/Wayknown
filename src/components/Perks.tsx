import type { PassportCountry } from '../lib/api';
import { countryArt, LEVELS } from '../lib/countries';
import { PERKS, progress, unlocked, type Perk } from '../lib/perks';

/** "Earn a Rare Italy stamp" */
export const askOf = ({ needs }: Perk) => {
  if ('countries' in needs) return `Explore ${needs.countries} countries`;
  const name = countryArt(needs.iso)!.name;
  if ('all' in needs) return `Collect all five ${name} stamps`;
  const level = LEVELS[needs.level - 1].name;
  return `Earn ${/^[AEIOU]/.test(level) ? 'an' : 'a'} ${level} ${name} stamp`;
};

/** The passport's third section: what the stamps have opened. */
export function Perks({ passport }: { passport: PassportCountry[] }) {
  const list = [...PERKS].sort((a, b) => Number(unlocked(b, passport)) - Number(unlocked(a, passport)));
  return (
    <section aria-labelledby="perks" className="mx-auto mt-5 w-full max-w-[560px]">
      <h2 id="perks" className="font-serif text-[30px] leading-tight font-bold">
        Travel perks
      </h2>
      <p className="font-serif text-[18px] italic">Your stamps open offers from local businesses.</p>
      <p className="ruled my-3 text-[16px] font-semibold text-red-deep!">Example offers</p>
      <ul className="grid gap-3.5">
        {list.map((p) => {
          const open = unlocked(p, passport);
          const [have, need] = progress(p, passport);
          return (
            <li key={p.id}>
              <a href={`#/perks/${p.id}`} className={`perk ${open ? '' : 'shut'}`}>
                <img src={p.art} alt="" className="perk-art" />
                <span className="perk-words">
                  <span className="block text-[14px] leading-tight font-bold text-red-deep">{p.place ? `${p.country}, ${p.place}` : p.country}</span>
                  <span className="block font-serif text-[19px] leading-tight font-bold">{p.title}</span>
                  <span className="block font-serif text-[27px] leading-tight font-bold text-teal">{p.off}% off</span>
                  <span className="perk-state">
                    {open ? <Tick /> : <Lock />}
                    <span>
                      {open ? 'Unlocked' : askOf(p)}
                      {!open && need > 1 && ` (${have} of ${need})`}
                    </span>
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-center text-[15px] text-navy-soft">These are examples to show the idea. They can’t be used yet.</p>
    </section>
  );
}

const Tick = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="11" fill="var(--color-teal)" />
    <path d="M6.800 12.400l3.600 3.600 7-7.600" fill="none" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const Lock = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="5" y="10.500" width="14" height="10" rx="1.500" />
    <path d="M8 10.500V7.500a4 4 0 0 1 8 0v3" />
  </svg>
);
