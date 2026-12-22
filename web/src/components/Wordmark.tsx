/** Wayknown wordmark: italic display serif in coral with a small plane leaving a trail. */
export function Wordmark() {
  return (
    <a href={import.meta.env.BASE_URL} aria-label="Wayknown home" className="flex items-center gap-1.5">
      <span
        className="text-[26px] leading-none text-coral italic"
        style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontVariationSettings: "'SOFT' 100, 'WONK' 1, 'opsz' 48" }}
      >
        Wayknown
      </span>
      <svg width="22" height="16" viewBox="0 0 22 16" aria-hidden="true" className="-mt-2">
        <path d="M1 13 C5 13 7 10 10 9" fill="none" stroke="var(--color-coral)" strokeWidth="1.4" strokeDasharray="2 2.5" strokeLinecap="round" />
        <path d="M11 9.5 L20.5 3 L21.5 4.5 L14.5 11 L15.5 14 L14 14.5 L12 11.8 L10 13 Z" fill="var(--color-coral)" />
      </svg>
    </a>
  );
}
