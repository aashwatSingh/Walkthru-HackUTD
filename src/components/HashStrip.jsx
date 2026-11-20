// A fingerprint you can see: one bar per character of a SHA-256 (64 bars), its height set by the character's
// value. Two different files never look alike, and a single changed bit redraws most of the strip. Bars that
// differ from `against` turn red.
export default function HashStrip({ hex, against, height = 32, className = '' }) {
  const chars = (hex || '').padEnd(64, ' ').slice(0, 64).split('');
  return (
    <span aria-hidden className={`flex items-end gap-px ${className}`} style={{ height }}>
      {chars.map((c, i) => {
        const v = Number.parseInt(c, 16);
        const known = Number.isFinite(v);
        const changed = known && against && against[i] !== c;
        return (
          <span key={i} className={`flex-1 origin-bottom rounded-[1px] transition-[transform,background-color] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${changed ? 'bg-alert' : 'bg-ink'}`}
            style={{ height: '100%', transform: `scaleY(${known ? (v + 2) / 17 : 0.06})`, transitionDelay: `${i * 6}ms` }} />
        );
      })}
    </span>
  );
}

// SHA-256 of a file the page serves, as hex. Resolves to '' where the browser can't hash (plain http).
export async function sha256Of(url) {
  if (!globalThis.crypto?.subtle) return '';
  const buf = await (await fetch(url)).arrayBuffer();
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
