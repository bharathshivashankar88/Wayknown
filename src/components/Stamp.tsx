import type { ReactNode } from 'react';

import { sceneFor } from '../lib/countries';

type StampProps = {
  iso: string;
  name: string;
  /** How lit the scene is, from 0 (dusk, lights off) to 1 (fully lit). */
  light: number;
  /** Line under the country name, e.g. "Waiting to be lit" or "Insider". */
  caption: ReactNode;
  /** Face value printed in the corner, e.g. light points. Leave out to hide it. */
  value?: ReactNode;
  className?: string;
};

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/**
 * A country's collectible postage stamp. The same component serves every screen:
 * the home screen shows it at dusk, the game raises `light` as answers land,
 * and the result shows it fully lit.
 */
export function Stamp({ iso, name, light, caption, value, className = '' }: StampProps) {
  const art = sceneFor(iso);
  const l = clamp(light);
  const layers = {
    stars: clamp(l / 0.35),
    landmarks: clamp(l / 0.55),
    streets: clamp((l - 0.35) / 0.5),
    lit: clamp((l - 0.85) / 0.15),
  };

  return (
    <div className={`perforated bg-stamp p-3 ${className}`}>
      <div className="relative aspect-[4/5] overflow-hidden bg-dusk" role="img" aria-label={`${name}, ${Math.round(l * 100)}% lit`}>
        {art ? (
          <>
            <img src={art.dusk} alt="" decoding="async" fetchPriority="high" className="absolute inset-0 size-full object-cover" />
            <Layer src={art.lights.landmarks} opacity={layers.landmarks} />
            <Layer src={art.lights.streets} opacity={layers.streets} />
            <Layer src={art.lit} opacity={layers.lit} />
          </>
        ) : (
          <Placeholder name={name} />
        )}
        <Stars opacity={layers.stars} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 shadow-[inset_0_0_0_1px_rgba(23,46,60,0.35)]" />
      </div>
      <div className="flex items-end justify-between gap-3 px-0.5 pt-2.5 pb-0.5">
        <div className="min-w-0">
          <p className="display truncate text-[26px] leading-none text-ink">{name}</p>
          <p className="mt-1 text-[13px] text-ink-soft">{caption}</p>
        </div>
        {value !== undefined && <div className="display shrink-0 text-right text-[26px] leading-none text-ink">{value}</div>}
      </div>
    </div>
  );
}

function Layer({ src, opacity }: { src: string; opacity: number }) {
  return (
    <img
      src={src}
      alt=""
      decoding="async"
      className="absolute inset-0 size-full object-cover transition-opacity duration-[1400ms] ease-(--ease-soft)"
      style={{ opacity }}
    />
  );
}

/** A few stars in the upper sky; they appear first as the player starts answering. */
function Stars({ opacity }: { opacity: number }) {
  const stars = [
    [12, 8, 1.4, 0],
    [28, 4, 1, 1.2],
    [47, 11, 1.2, 0.6],
    [66, 6, 1.5, 2],
    [83, 12, 1, 1.6],
    [91, 3, 1.2, 0.3],
    [37, 17, 0.9, 2.4],
    [74, 19, 1, 0.9],
  ];
  return (
    <svg
      viewBox="0 0 100 125"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="absolute inset-0 size-full transition-opacity duration-[1400ms]"
      style={{ opacity }}
    >
      {stars.map(([x, y, r, delay], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={r * 0.55}
          fill="#fff6d8"
          style={{ animation: `twinkle 3.2s ease-in-out ${delay}s infinite` }}
        />
      ))}
    </svg>
  );
}

function Placeholder({ name }: { name: string }) {
  return (
    <div className="absolute inset-0 flex items-end justify-center bg-[linear-gradient(180deg,#1a2540_0%,#2c3b63_60%,#4a3f5f_100%)] pb-6">
      <span className="display text-[22px] text-[#f6e5c6]/80">{name}</span>
    </div>
  );
}
