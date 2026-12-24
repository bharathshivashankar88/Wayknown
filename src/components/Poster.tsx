import type { ReactNode } from 'react';

const WASHI = `${import.meta.env.BASE_URL}scenes/washi.webp`;

/** The closed map, filling the screen: paper, the sun, and one instruction inside it. */
export function Poster({ country, children, title }: { country: string; children?: ReactNode; title?: ReactNode }) {
  const longest = Math.max('Unfold'.length, ...country.split(' ').map((w) => w.length));
  return (
    <div className="flex min-h-dvh flex-col items-center bg-paper bg-size-[455px]" style={{ backgroundImage: `url(${WASHI})` }}>
      <div className="sun relative grid shrink-0 place-items-center rounded-full bg-coral text-center">
        {title ?? (
          <span className="display text-paper" style={{ fontSize: `calc(var(--sun) * ${Math.min(0.265, 1.45 / longest)})`, lineHeight: 0.98 }}>
            Unfold
            <br />
            {country}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}
