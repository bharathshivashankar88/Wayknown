import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';

/** before: page is still turning, landing: just opened for the first time, still: seen already */
export type Moment = 'before' | 'landing' | 'still';
/** `short` names the page on the buttons that lead to it. */
export type Sheet = { id: string; label: string; short: string; draw: (moment: Moment) => ReactNode };

const TURN = 850;
const wide = () => matchMedia('(min-width: 860px)').matches;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A booklet. Sheet 0 is the cover. Wide screens show two pages at once, phones one.
 * `open` is the sheet to show; the book turns there by itself.
 */
export function Book({ sheets, open, onOpen, leather, children }: { sheets: Sheet[]; open: number; onOpen: (sheet: number) => void; /** the colour of its cover */ leather: string; children?: ReactNode }) {
  const [spread, setSpread] = useState(wide);
  // on wide screens a view is a pair of pages (0 is the closed cover), on phones it is one page
  const viewOf = useCallback((sheet: number) => (spread ? Math.ceil(sheet / 2) : sheet), [spread]);
  const last = viewOf(sheets.length - 1);
  const [at, setAt] = useState(0);
  const [turn, setTurn] = useState<{ to: number; go: boolean } | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  const want = Math.min(viewOf(open), last);

  useEffect(() => {
    const m = matchMedia('(min-width: 860px)');
    const change = () => {
      setTurn(null);
      setSpread(m.matches);
      setAt(m.matches ? Math.ceil(open / 2) : open);
    };
    m.addEventListener('change', change);
    return () => m.removeEventListener('change', change);
  }, [open]);

  // turn towards the wanted view: put the leaf in place, then swing it on the next frame
  useEffect(() => {
    if (want === at) return;
    const quick = calm();
    const lift = setTimeout(() => setTurn({ to: want, go: false }), at === 0 && !quick ? 450 : 0);
    const swing = setTimeout(() => setTurn({ to: want, go: true }), (at === 0 && !quick ? 450 : 0) + 40);
    const lay = setTimeout(
      () => {
        setAt(want);
        setTurn(null);
      },
      quick ? 0 : (at === 0 ? 450 : 0) + 40 + TURN,
    );
    return () => [lift, swing, lay].forEach(clearTimeout);
  }, [want, at]);

  const pagesOf = (view: number): [Sheet | undefined, Sheet | undefined] => (spread ? [sheets[view * 2 - 1], sheets[view * 2]] : [undefined, sheets[view]]);
  const [left, right] = pagesOf(at);
  const settled = !turn && want === at;

  // stamps land the first time a page is opened, then stay
  const showing = settled ? [left?.id, right?.id].filter(Boolean).join() : '';
  useEffect(() => {
    if (!showing) return;
    const t = setTimeout(() => setSeen((s) => [...new Set([...s, ...showing.split(',')])]), 1600);
    return () => clearTimeout(t);
  }, [showing]);
  const draw = (s: Sheet | undefined, side: 'left' | 'right', resting: boolean) =>
    s && (
      <div className={`leaf-page ${side} ${s.id === 'cover' ? 'cover' : ''}`}>{s.draw(seen.includes(s.id) ? 'still' : resting && settled ? 'landing' : 'before')}</div>
    );

  const move = (by: number) => {
    const view = Math.max(0, Math.min(last, want + by));
    if (view !== want) onOpen(spread ? Math.min(view * 2, sheets.length - 1) : view);
  };
  const nameOf = (view: number) => pagesOf(view).find(Boolean)?.short ?? '';
  const start = useRef<number | null>(null);
  const swipe = (e: PointerEvent) => {
    if (start.current === null) return;
    const dx = e.clientX - start.current;
    start.current = null;
    if (Math.abs(dx) > 45) move(dx < 0 ? 1 : -1);
  };

  const ahead = turn && turn.to > at;
  const [tl, tr] = turn ? pagesOf(turn.to) : [];
  const closed = at === 0 && !turn?.go;
  return (
    <div
      className="book-wrap"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') move(1);
        if (e.key === 'ArrowLeft') move(-1);
      }}
    >
      <div
        className="book"
        style={{ ['--leather' as string]: leather }}
        data-closed={closed}
        onPointerDown={(e) => {
          start.current = e.pointerType === 'mouse' ? null : e.clientX;
        }}
        onPointerUp={swipe}
        onPointerCancel={() => (start.current = null)}
      >
        {spread && <div className="half left">{draw(turn && !ahead ? tl : left, 'left', !turn)}</div>}
        <div className="half right">{draw(turn && ahead ? tr : right, 'right', !turn)}</div>
        {turn && (
          <div className="leaf" inert data-turned={ahead ? turn.go : !turn.go}>
            <div className="leaf-side">{draw(ahead ? right : tr, 'right', false)}</div>
            <div className="leaf-side back">{spread ? draw(ahead ? tl : left, 'left', false) : <div className="leaf-page left" />}</div>
          </div>
        )}
      </div>
      <nav aria-label="Pages" className="turners">
        <Turner to={want > 0 ? nameOf(want - 1) : ''} say="Previous page" onClick={() => move(-1)} />
        <div className="flex flex-wrap items-center justify-center gap-3">{children}</div>
        <Turner next to={want < last ? nameOf(want + 1) : ''} say="Next page" onClick={() => move(1)} />
      </nav>
      <p role="status" className="sr-only">
        {settled && [left?.label, right?.label].filter(Boolean).join(' and ')}
      </p>
    </div>
  );
}

/** A button named after the page it opens; an empty place at either end of the book. */
const Turner = ({ to, say, next, onClick }: { to: string; say: string; next?: boolean; onClick: () => void }) =>
  to ? (
    <button type="button" className={`turner ${next ? 'next' : ''}`} onClick={onClick} aria-label={`${say}: ${to}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20 12H4.500M11 5l-7 7 7 7" />
      </svg>
      <span>{to}</span>
    </button>
  ) : (
    <span />
  );
