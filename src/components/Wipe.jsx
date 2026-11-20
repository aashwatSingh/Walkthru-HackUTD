import { useEffect, useRef, useState } from 'react';
import { ChevronsLeftRight } from 'lucide-react';

// Before/after wipe: drag anywhere on the photo (or use the arrow keys) to move the divider.
// The whole surface is a real range input, invisible, laid over the images: dragging, touch, keyboard and
// screen readers all work the way a slider always does. Move-in is on the left, move-out on the right.
//
// Optional details:
// - markers: [{ n, x, y }] in % of the frame: numbered evidence markers on the move-out photo. Each one appears
//   only once the divider has uncovered the spot it marks.
// - stamps: { before, after }: the date an old film camera would burn into each photo's corner.
// - autoplay: sweep the divider once when the photo first scrolls into view, so people see it moves.
//   Stops for good the moment the person touches it; skipped with reduced motion.
const SWEEP = [[0, null], [700, 18], [1700, 82], [2500, null]]; // [ms, position]; null = the starting position
const ease = (t) => 1 - (1 - t) ** 4;

export default function Wipe({
  beforeUrl, afterUrl, beforeAlt = 'Move-in', afterAlt = 'Move-out',
  beforeLabel = 'Move-in', afterLabel = 'Move-out',
  label = 'Comparison slider', initial = 50, aspect = 'aspect-[4/3]', className = '', onMove,
  markers = [], stamps = null, autoplay = false,
}) {
  const [pos, setPos] = useState(initial);
  const box = useRef(null);
  const touched = useRef(false);

  useEffect(() => {
    const el = box.current;
    if (!autoplay || !el || !('IntersectionObserver' in window)) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    let frame = 0;
    let timer = 0;
    const play = () => {
      const start = performance.now();
      const step = (now) => {
        if (touched.current) return;
        const t = now - start;
        const i = SWEEP.findIndex(([at]) => at > t);
        if (i === -1) { setPos(initial); return; }
        const [a0, p0] = SWEEP[i - 1];
        const [a1, p1] = SWEEP[i];
        const from = p0 ?? initial;
        const to = p1 ?? initial;
        setPos(Math.round(from + (to - from) * ease((t - a0) / (a1 - a0))));
        frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { io.disconnect(); timer = setTimeout(play, 500); }
    }, { threshold: 0.55 });
    io.observe(el);
    return () => { io.disconnect(); clearTimeout(timer); cancelAnimationFrame(frame); };
  }, [autoplay, initial]);

  const change = (e) => {
    touched.current = true;
    const v = Number(e.target.value);
    setPos(v);
    onMove?.(v);
  };

  return (
    <div ref={box} className={`group/wipe relative isolate w-full select-none overflow-hidden rounded-xl bg-linen ${aspect} ${className}`}>
      <img src={afterUrl} alt={afterAlt} className="absolute inset-0 h-full w-full object-cover" draggable={false} />
      <img src={beforeUrl} alt={beforeAlt} className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} draggable={false} />

      {/* evidence markers on the move-out photo: visible only where it has been uncovered */}
      {markers.map((m) => {
        const shown = m.x > pos;
        return (
          <span key={m.n} aria-hidden className="pointer-events-none absolute z-[4] text-[13px] transition-[opacity,transform] duration-300 ease-out sm:text-[15px]"
            style={{ left: `${m.x}%`, top: `${m.y}%`, opacity: shown ? 1 : 0, transform: `translate(-50%, ${shown ? '-100%' : '-135%'})` }}>
            <span className="marker"><span>{m.n}</span></span>
          </span>
        );
      })}

      {stamps && (
        <>
          <span aria-hidden className={`datestamp pointer-events-none absolute bottom-2.5 left-3 z-[4] transition-opacity ${pos < 24 ? 'opacity-0' : ''}`}>{stamps.before}</span>
          <span aria-hidden className={`datestamp pointer-events-none absolute bottom-2.5 right-3 z-[4] transition-opacity ${pos > 76 ? 'opacity-0' : ''}`}>{stamps.after}</span>
        </>
      )}

      <span className={`pointer-events-none absolute left-3 top-3 z-[5] rounded-full bg-paper/95 px-2.5 py-0.5 text-[11px] font-semibold text-ink shadow-[0_1px_3px_rgba(31,28,24,0.18)] transition-opacity ${pos < 12 ? 'opacity-0' : ''}`}>{beforeLabel}</span>
      <span className={`pointer-events-none absolute right-3 top-3 z-[5] rounded-full bg-paper/95 px-2.5 py-0.5 text-[11px] font-semibold text-ink shadow-[0_1px_3px_rgba(31,28,24,0.18)] transition-opacity ${pos > 88 ? 'opacity-0' : ''}`}>{afterLabel}</span>

      {/* the divider and its handle */}
      <div className="laser pointer-events-none absolute inset-y-0 z-[5] w-[3px] -translate-x-1/2" style={{ left: `${pos}%` }}>
        <span className="absolute left-1/2 top-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-clay bg-paper text-clay shadow-[0_2px_8px_rgba(31,28,24,0.25)] transition-transform duration-150 group-hover/wipe:scale-110 group-has-[input:focus-visible]/wipe:scale-110 group-has-[input:focus-visible]/wipe:outline group-has-[input:focus-visible]/wipe:outline-2 group-has-[input:focus-visible]/wipe:outline-offset-2 group-has-[input:focus-visible]/wipe:outline-white">
          <ChevronsLeftRight size={17} aria-hidden />
        </span>
      </div>
      <input type="range" min={0} max={100} value={pos} onChange={change} onPointerDown={() => { touched.current = true; }} aria-label={label}
        className="absolute inset-0 z-[6] m-0 h-full w-full cursor-ew-resize opacity-0" />
    </div>
  );
}
