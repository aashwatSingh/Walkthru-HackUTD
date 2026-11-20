import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

// The WalkThru mark: the white W-on-T logo on a black tile, exactly as it was drawn.
export function Mark({ size = 40, className = '' }) {
  return (
    <span style={{ width: size, height: size }}
      className={`flex shrink-0 items-center justify-center rounded-[10px] bg-ink transition-[box-shadow] duration-200 ${className}`}>
      <img src="/brand/walkthrough-mark.png" alt="" width={Math.round(size * 0.58)} height={Math.round(size * 0.58 * 437 / 292)}
        className="h-auto w-[58%] select-none" draggable={false} />
    </span>
  );
}

export function Logo({ to = '/', className = '' }) {
  return (
    <Link to={to} className={`group flex items-center gap-2.5 rounded-md ${className}`}>
      <Mark className="group-hover:shadow-[0_0_0_3px_rgba(198,90,53,0.35)]" />
      <span className="font-heading text-[21px] font-semibold tracking-[-0.02em] text-ink">WalkThru</span>
    </Link>
  );
}

// Scroll reveal that never hides anything: content is always visible (to people, crawlers, link previews and
// print). An element that starts below the fold plays a short rise once it scrolls into view.
export function Reveal({ children, delay = 0, className = '', as: Tag = 'div' }) {
  const ref = useRef(null);
  const [play, setPlay] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return undefined; // already on screen
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setPlay(true); io.disconnect(); }
    }, { threshold: 0.12 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} data-reveal={play ? 'play' : undefined} className={className} style={play ? { animationDelay: `${delay}ms` } : undefined}>
      {children}
    </Tag>
  );
}

// True once the element has scrolled into view (used to start an animation only when it can be seen).
export function useInView(threshold = 0.3) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) { setSeen(true); return undefined; }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setSeen(true); io.disconnect(); }
    }, { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, seen];
}

// A numbered evidence marker (the yellow tent investigators set beside each piece of evidence).
export const EvidenceMarker = ({ n, className = '', label }) => (
  <span className={`marker ${className}`} aria-label={label} role={label ? 'img' : undefined}><span aria-hidden={!!label}>{n}</span></span>
);
