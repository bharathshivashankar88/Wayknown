import type { AnchorHTMLAttributes, ComponentProps, ReactNode, SVGProps } from 'react';

import { BRAND, DEMO, LINK } from '../lib/brand';
import { ANIMALS, useCrest } from '../lib/identity';
import { LOGO } from '../lib/logo';

const SHAPE = 'flex min-h-14 w-full items-center justify-center rounded-[18px] px-6 text-[22px] font-bold transition-[transform,background-color] duration-150 active:scale-[0.98]';
const MAIN = `${SHAPE} bg-red font-serif text-page hover:bg-red-deep disabled:opacity-60`;
const OUTLINE = `${SHAPE} border-2 border-red bg-page font-serif text-red hover:bg-red/5`;

type Look = { outline?: boolean };
export const Button = ({ outline, className = '', ...p }: ComponentProps<'button'> & Look) => (
  <button type="button" {...p} className={`${outline ? OUTLINE : MAIN} ${className}`} />
);
export const ButtonLink = ({ outline, className = '', ...p }: AnchorHTMLAttributes<HTMLAnchorElement> & Look) => (
  <a {...p} className={`${outline ? OUTLINE : MAIN} ${className}`} />
);
export const TextLink = ({ className = '', ...p }: AnchorHTMLAttributes<HTMLAnchorElement>) => (
  <a {...p} className={`inline-flex min-h-11 items-center justify-center text-[16px] font-semibold text-red underline-offset-4 hover:underline ${className}`} />
);

/** The logo itself, in the colour of the text around it, with its red dot */
export const Wordmark = ({ dot = 'var(--color-red)', ...p }: SVGProps<SVGSVGElement> & { dot?: string }) => (
  <svg viewBox={LOGO.box} aria-hidden="true" {...p}>
    <path d={LOGO.word} fill="currentColor" />
    <circle cx={LOGO.dot[0]} cy={LOGO.dot[1]} r={LOGO.dot[2]} fill={dot} />
  </svg>
);
export const Logo = () => (
  <a href="#/" aria-label={`${BRAND}, home`} className="flex min-h-11 items-center text-navy">
    <Wordmark className="w-[124px]" />
  </a>
);

/** A title between two short lines, as on an old postcard */
export const Rule = ({ children, as: Tag = 'p', className = '' }: { children: ReactNode; as?: 'p' | 'h1'; className?: string }) => (
  <div className={`flex items-center justify-center gap-4 ${className}`}>
    <span className="h-px w-11 bg-navy/60" />
    <Tag className="font-bold text-navy">{children}</Tag>
    <span className="h-px w-11 bg-navy/60" />
  </div>
);

export const CalendarIcon = () => (
  <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <rect x="3" y="5" width="18" height="16" rx="3" />
    <path d="M3 10h18M8 2.8v4M16 2.8v4" />
    <path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01M16 17.5h.01" strokeWidth="2.2" />
  </svg>
);
export const PassportIcon = () => (
  <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <rect x="3.5" y="2.5" width="17" height="19" rx="2.5" />
    <circle cx="12" cy="12" r="5" />
    <path d="M7 12h10M12 7c-2.6 3-2.6 7 0 10M12 7c2.6 3 2.6 7 0 10" />
  </svg>
);

export const RankingIcon = () => (
  <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 3.5h10v6a5 5 0 0 1-10 0zM7 5H3.500c0 3.500 1.200 5.500 4 6M17 5h3.500c0 3.500-1.200 5.500-4 6M12 14.500v3.500M8 20.500c0-1.500 1.500-2.500 4-2.500s4 1 4 2.500z" />
  </svg>
);

export const PersonIcon = () => (
  <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4.2" />
    <path d="M4 20.5c.8-4.2 4-6.3 8-6.3s7.2 2.1 8 6.3" />
  </svg>
);

export const HomeIcon = () => (
  <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3.500 11 12 3.800 20.500 11M5.800 9.300V20h12.400V9.300M10 20v-5.500h4V20" />
  </svg>
);

export type Tab = 'Home' | 'Today' | 'Ranking' | 'Passport' | 'Profile';
const TABS: { href: string; name: Tab; icon: ReactNode }[] = [
  { href: '#/', name: 'Home', icon: <HomeIcon /> },
  { href: '#/today', name: 'Today', icon: <CalendarIcon /> },
  { href: '#/ranking', name: 'Ranking', icon: <RankingIcon /> },
  { href: '#/passport', name: 'Passport', icon: <PassportIcon /> },
];

/** Header, content and, away from the game, the three tabs */
export function Page({ tab, children, right, className = '' }: { tab?: Tab; children: ReactNode; right?: ReactNode; className?: string }) {
  const crest = useCrest();
  return (
    <div className={`mx-auto flex min-h-dvh w-full max-w-[460px] flex-col px-5 min-[860px]:max-w-[1240px] min-[860px]:px-10 ${className}`}>
      <header className="flex h-[clamp(52px,8dvh,72px)] shrink-0 items-center justify-between">
        <Logo />
        {DEMO && (
          <a href={LINK} title="Open the real game" className={`sample ${right && !tab ? 'max-[560px]:hidden' : ''} rounded-full bg-amber px-3 py-1 text-[13px] font-bold text-navy`}>
            {tab && !right ? 'Sample data' : 'Sample'}
          </a>
        )}
        <div className="flex items-center gap-2">
          {right}
          {tab && (
            <a href="#/profile" aria-label="Your profile" aria-current={tab === 'Profile' ? 'page' : undefined} className={`grid size-12 place-items-center rounded-full ${crest ? '' : 'border-2 border-navy'} hover:bg-navy/5 aria-[current]:ring-2 aria-[current]:ring-red`}>
              {crest ? <Emblem crest={crest} className="size-12" /> : <PersonIcon />}
            </a>
          )}
        </div>
      </header>
      <main className="flex flex-1 flex-col pb-4">{children}</main>
      {tab && (
        <nav aria-label="Main" className="sticky bottom-0 -mx-5 z-10 tabs grid grid-cols-4 border-t border-line bg-page px-5 pb-[env(safe-area-inset-bottom)] min-[860px]:mx-0">
          {TABS.map((t) => (
            <a
              key={t.name}
              href={t.href}
              aria-current={tab === t.name ? 'page' : undefined}
              className={`relative flex min-h-16 flex-col items-center justify-center gap-0.5 text-[15px] font-semibold ${tab === t.name ? 'text-red' : 'text-navy'}`}
            >
              {t.icon}
              {t.name}
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}

/** Views of the same page */
export const Switch = ({ options }: { options: { name: string; on: boolean; href?: string; go?: () => void }[] }) => (
  <div className="switch">
    {options.map(({ name, on, href, go }) =>
      href ? (
        <a key={name} href={href} aria-current={on ? 'page' : undefined}>
          {name}
        </a>
      ) : (
        <button key={name} type="button" onClick={go} aria-current={on ? 'page' : undefined}>
          {name}
        </button>
      ),
    )}
  </div>
);

/** The page's name between two flourishes, as on the title page of an atlas */
export const Heading = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <h1 className={`heading ${className}`}>
    <Flourish />
    <span>{children}</span>
    <Flourish />
  </h1>
);
const Flourish = () => (
  <svg viewBox="0 0 54 16" aria-hidden="true">
    <path d="M12 3h30M0 8h54M12 13h30" />
  </svg>
);

/** Every traveller's animal, engraved. A name without a known animal carries a compass. */
export const emblemOf = (crest: string) => {
  const animal = crest.toLowerCase();
  return `${import.meta.env.BASE_URL}art/emblems/${ANIMALS.some((a) => a.toLowerCase() === animal) ? animal : 'compass'}.webp`;
};
export const Emblem = ({ crest, className = '' }: { crest: string; className?: string }) => <img src={emblemOf(crest)} alt="" width="240" height="240" className={`emblem ${className}`} />;

export const ClockIcon = () => (
  <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="#9a6a14" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9.5" />
    <path d="M12 6.500V12l3.500 2.500" />
  </svg>
);

/** The way back to the page above */
export const Back = ({ href, children }: { href: string; children: string }) => (
  <a href={href} className="inline-flex min-h-11 items-center gap-2 self-start text-[16px] font-semibold text-red underline-offset-4 hover:underline">
    <svg viewBox="0 0 24 24" className="w-5" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 12H4.500M11 5l-7 7 7 7" />
    </svg>
    {children}
  </a>
);
