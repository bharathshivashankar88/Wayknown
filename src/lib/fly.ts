/** Sends a copy of an element to another place on the page, shrinking to fit, then removes it. */
export function flyTo(from: Element | null, to: Element | null) {
  if (!from || !to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  if (!b.width) return; // the row is hidden while the keyboard is open
  const copy = from.cloneNode(true) as HTMLElement;
  copy.className = 'pointer-events-none fixed z-50 m-0';
  copy.setAttribute('aria-hidden', 'true');
  Object.assign(copy.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
  document.body.append(copy);
  const x = b.left + b.width / 2 - (a.left + a.width / 2);
  const y = b.top + b.height / 2 - (a.top + a.height / 2);
  const size = b.height / a.height;
  copy
    .animate(
      [
        { transform: 'rotate(-2deg)' },
        { transform: `translate(${x * 0.45}px, ${y * 0.75 - 26}px) scale(${(1 + size) / 2}) rotate(7deg)`, offset: 0.55 },
        { transform: `translate(${x}px, ${y}px) scale(${size}) rotate(0deg)`, opacity: 1, offset: 0.92 },
        { transform: `translate(${x}px, ${y}px) scale(${size})`, opacity: 0 },
      ],
      { duration: 520, easing: 'cubic-bezier(.45,0,.3,1)' },
    )
    .finished.catch(() => {})
    .finally(() => copy.remove());
}
