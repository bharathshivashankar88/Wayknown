import { useEffect, useRef, useState } from 'react';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** True once the element has come a good way up the screen, and from then on. Straight away for people who want less motion. */
export function useSeen<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(calm);
  useEffect(() => {
    if (seen || !ref.current) return;
    const eye = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { rootMargin: '0px 0px -28% 0px' });
    eye.observe(ref.current);
    return () => eye.disconnect();
  }, [seen]);
  return [ref, seen] as const;
}
