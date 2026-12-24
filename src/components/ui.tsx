import type { AnchorHTMLAttributes, ComponentProps, ReactNode } from 'react';

import { BRAND } from '../lib/brand';

const SHAPE = 'flex min-h-14 w-full items-center justify-center rounded-full px-6 text-[21px] font-bold transition-[transform,background-color] duration-150 active:scale-[0.98]';
const MAIN = `${SHAPE} bg-red text-page hover:bg-red-deep disabled:opacity-60`;
const OUTLINE = `${SHAPE} border-2 border-navy text-navy hover:bg-navy/5`;

type Look = { outline?: boolean };
export const Button = ({ outline, className = '', ...p }: ComponentProps<'button'> & Look) => (
  <button type="button" {...p} className={`${outline ? OUTLINE : MAIN} ${className}`} />
);
export const ButtonLink = ({ outline, className = '', ...p }: AnchorHTMLAttributes<HTMLAnchorElement> & Look) => (
  <a {...p} className={`${outline ? OUTLINE : MAIN} ${className}`} />
);
export const TextLink = ({ className = '', ...p }: AnchorHTMLAttributes<HTMLAnchorElement>) => (
  <a {...p} className={`inline-flex min-h-11 items-center justify-center text-[16px] font-semibold text-teal underline-offset-4 hover:underline ${className}`} />
);

export const Logo = () => (
  <a href="#/" aria-label={`${BRAND}, home`} className="font-logo text-[33px] leading-none font-bold tracking-[-0.03em] text-navy">
    {BRAND}
    <span className="text-red">.</span>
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

const TABS = [
  { href: '#/', name: 'Today', icon: <CalendarIcon /> },
  { href: '#/passport', name: 'Passport', icon: <PassportIcon /> },
];

/** Header, content and, away from the game, the two tabs */
export function Page({ tab, children, right }: { tab?: 'Today' | 'Passport'; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[460px] flex-col px-5 min-[860px]:max-w-[1080px] min-[860px]:px-10">
      <header className="flex h-[clamp(52px,8dvh,72px)] shrink-0 items-center justify-between">
        <Logo />
        {right}
      </header>
      <main className="flex flex-1 flex-col pb-4">{children}</main>
      {tab && (
        <nav aria-label="Main" className="sticky bottom-0 -mx-5 grid grid-cols-2 border-t border-line bg-page px-5 pb-[env(safe-area-inset-bottom)] min-[860px]:mx-0">
          {TABS.map((t) => (
            <a
              key={t.name}
              href={t.href}
              aria-current={tab === t.name ? 'page' : undefined}
              className={`relative flex min-h-15 items-center justify-center gap-2.5 text-[17px] font-semibold ${tab === t.name ? 'text-navy' : 'text-navy-soft'}`}
            >
              {t.icon}
              {t.name}
              {tab === t.name && <span className="absolute inset-x-6 bottom-1.5 mx-auto h-1 max-w-[170px] rounded-full bg-red" />}
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}
