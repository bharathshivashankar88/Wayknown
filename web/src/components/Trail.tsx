import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { STAGES } from '../lib/stages';
import { smoothPath, type Pt, type TrailArt } from '../lib/trails';

type Props = {
  trail: TrailArt;
  /** Stage reached, 0 (Newcomer) to 4 (Wayfinder). */
  stage: number;
  /** Progress toward the next stage, 0 to 1. */
  toward: number;
  /** Changes on every correct answer, to play a sparkle at the marker. */
  pulse: number;
};

/**
 * The journey drawn over a country's illustration. The trail fills with gold as the
 * player progresses, a marker travels along it, and flags light up at each stage.
 */
const motionQuery = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
const subscribe = (cb: () => void) => {
  motionQuery?.addEventListener('change', cb);
  return () => motionQuery?.removeEventListener('change', cb);
};
const useReducedMotion = () => useSyncExternalStore(subscribe, () => !!motionQuery?.matches, () => false);

export function Trail({ trail, stage, toward, pulse }: Props) {
  const reduce = useReducedMotion();
  const d = useMemo(() => smoothPath(trail.points), [trail.points]);
  const pathRef = useRef<SVGPathElement>(null);
  const [geo, setGeo] = useState<{ total: number; gates: number[] } | null>(null);

  // Measure the path once: its length and where each stage gate sits along it.
  useLayoutEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    const total = path.getTotalLength();
    const samples = 600;
    const along = (p: Pt) => {
      let best = 0;
      let bestDist = Infinity;
      for (let i = 0; i <= samples; i++) {
        const at = path.getPointAtLength((total * i) / samples);
        const dist = (at.x - p[0]) ** 2 + (at.y - p[1]) ** 2;
        if (dist < bestDist) [best, bestDist] = [(total * i) / samples, dist];
      }
      return best;
    };
    setGeo({ total, gates: [0, ...trail.gates.map(along)] });
  }, [d, trail.gates]);

  const progress = geo
    ? stage >= 4
      ? geo.total
      : geo.gates[stage] + Math.min(0.97, toward) * (geo.gates[stage + 1] - geo.gates[stage])
    : 0;
  const marker = geo && pathRef.current ? pathRef.current.getPointAtLength(progress) : null;

  return (
    <svg viewBox={`0 0 ${trail.width} ${trail.height}`} className="absolute inset-0 size-full" aria-hidden="true">
      <defs>
        <filter id="trail-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>

      {/* the trail still to walk: dotted along the painted path */}
      <path ref={pathRef} d={d} fill="none" stroke="none" />
      <path d={d} fill="none" stroke="#172e3c" strokeOpacity="0.25" strokeWidth="13" strokeLinecap="round" strokeDasharray="0 26" />
      <path d={d} fill="none" stroke="#fffdf5" strokeWidth="9" strokeLinecap="round" strokeDasharray="0 26" />

      {geo && (
        <g>
          {/* walked so far: a warm glow under a gold path */}
          <path
            d={d}
            fill="none"
            stroke="var(--color-sun)"
            strokeWidth="44"
            strokeLinecap="round"
            filter="url(#trail-glow)"
            opacity="0.75"
            strokeDasharray={geo.total}
            strokeDashoffset={geo.total - progress}
            className="transition-[stroke-dashoffset] duration-[900ms] ease-(--ease-soft)"
          />
          <path
            d={d}
            fill="none"
            stroke="#f7b733"
            strokeWidth="30"
            strokeLinecap="round"
            strokeDasharray={geo.total}
            strokeDashoffset={geo.total - progress}
            className="transition-[stroke-dashoffset] duration-[900ms] ease-(--ease-soft)"
          />
          <mask id="walked" maskUnits="userSpaceOnUse" x="0" y="0" width={trail.width} height={trail.height}>
            <path
              d={d}
              fill="none"
              stroke="#fff"
              strokeWidth="40"
              strokeDasharray={geo.total}
              strokeDashoffset={geo.total - progress}
              className="transition-[stroke-dashoffset] duration-[900ms] ease-(--ease-soft)"
            />
          </mask>
          <path d={d} fill="none" stroke="#fffbe8" strokeWidth="9" strokeLinecap="round" strokeDasharray="0 24" mask="url(#walked)" />
        </g>
      )}

      {trail.flags.map(([x, y, w, h], i) => {
        const reached = stage >= i + 1;
        const isNext = stage === i;
        const fill = reached ? 'var(--color-sun)' : isNext ? 'var(--color-lagoon-deep)' : '#fffdf5';
        const ink = reached ? 'var(--color-ink)' : isNext ? '#ffffff' : 'var(--color-ink)';
        return (
          <g key={i} className="transition-opacity duration-500">
            <line x1={x + 18} y1={y + h} x2={trail.gates[i][0]} y2={trail.gates[i][1]} stroke="#172e3c" strokeOpacity="0.55" strokeWidth="4" strokeLinecap="round" />
            <circle cx={trail.gates[i][0]} cy={trail.gates[i][1]} r="7" fill={reached ? 'var(--color-sun)' : '#fffdf5'} stroke="#172e3c" strokeOpacity="0.5" strokeWidth="3" />
            <rect x={x - 6} y={y - 6} width={w + 12} height={h + 12} rx={(h + 12) / 2} fill="#00000022" />
            <rect x={x - 4} y={y - 4} width={w + 8} height={h + 8} rx={(h + 8) / 2} fill={fill} stroke="#172e3c" strokeOpacity="0.15" strokeWidth="2" />
            <path
              d={`M${x + 22} ${y + h - 10} V${y + 10} l18 5 l-18 5`}
              fill={ink}
              stroke={ink}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <text
              x={x + 48}
              y={y + h / 2 + 9}
              fontSize={Math.round(h * 0.56)}
              fontWeight="700"
              fill={ink}
              fontFamily="Fraunces Variable, Georgia, serif"
            >
              {STAGES[i + 1].name}
            </text>
          </g>
        );
      })}

      {marker && (
        <g style={{ transform: `translate(${marker.x}px, ${marker.y}px)` }} className="transition-transform duration-[900ms] ease-(--ease-soft)">
          <circle r="34" fill="var(--color-sun)" opacity="0.35">
            {!reduce && <animate attributeName="r" values="26;40;26" dur="2.4s" repeatCount="indefinite" />}
          </circle>
          <circle r="19" fill="#fffbe8" stroke="var(--color-coral)" strokeWidth="6" />
          <circle r="7" fill="var(--color-coral)" />
          {pulse > 0 && !reduce && <Sparkle key={pulse} />}
        </g>
      )}
    </svg>
  );
}

/** A short burst of light at the marker when an answer lands. */
function Sparkle() {
  const rays = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);
  return (
    <g className="pointer-events-none">
      <circle r="20" fill="none" stroke="var(--color-sun)" strokeWidth="5">
        <animate attributeName="r" from="20" to="90" dur="0.8s" fill="freeze" />
        <animate attributeName="opacity" from="1" to="0" dur="0.8s" fill="freeze" />
      </circle>
      {rays.map((a, i) => (
        <line key={i} x1={Math.cos(a) * 26} y1={Math.sin(a) * 26} x2={Math.cos(a) * 40} y2={Math.sin(a) * 40} stroke="#fffbe8" strokeWidth="5" strokeLinecap="round">
          <animateTransform attributeName="transform" type="scale" from="1" to="2.2" dur="0.7s" fill="freeze" />
          <animate attributeName="opacity" from="1" to="0" dur="0.7s" fill="freeze" />
        </line>
      ))}
    </g>
  );
}
