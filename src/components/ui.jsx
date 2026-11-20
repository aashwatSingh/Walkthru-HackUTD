import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, CheckCircle2, Copy, Maximize2, X, XCircle } from 'lucide-react';
import { PHASE_META, STATUS_META, shortHash } from '../lib/format.js';
import { getMediaUrl } from '../lib/dbService.js';

// ───────── pointer light ─────────
// One listener for the whole app: any [data-lit] surface learns where the pointer is (--mx / --my) and the CSS
// in index.css paints a soft glow and a lit border there. Skipped on touch screens.
export function usePointerLight() {
  useEffect(() => {
    if (!window.matchMedia?.('(hover: hover)').matches) return undefined;
    let frame = 0;
    let last = null;
    const paint = () => {
      frame = 0;
      const el = last?.target?.closest?.('[data-lit]');
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${last.clientX - r.left}px`);
      el.style.setProperty('--my', `${last.clientY - r.top}px`);
    };
    const onMove = (e) => {
      last = e;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    return () => { document.removeEventListener('pointermove', onMove); cancelAnimationFrame(frame); };
  }, []);
}

// Loading: warm linen blocks in the shape of a page (a heading, a summary strip, then cards), with the words for
// screen readers and anyone who reads the small print.
export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="mx-auto w-full max-w-5xl px-1 py-6" role="status" aria-live="polite">
      <div className="skeleton h-9 w-64 max-w-[70%]" />
      <div className="skeleton mt-3 h-4 w-96 max-w-[90%]" />
      <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-24" style={{ animationDelay: `${i * 120}ms` }} />)}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {[0, 1].map((i) => <div key={i} className="skeleton h-44" style={{ animationDelay: `${(i + 4) * 120}ms` }} />)}
      </div>
      <p className="mt-5 text-center text-sm text-stone">{label}</p>
    </div>
  );
}

// ───────── chips ─────────
export function Chip({ cls = 'border-sand bg-linen text-walnut', children, live = false, title, className = '' }) {
  return (
    <span className={`chip ${cls} ${className}`} title={title}>
      <span className={`chip-dot ${live ? 'live-dot' : ''}`} aria-hidden />
      {children}
    </span>
  );
}

export const StatusBadge = ({ status }) => {
  const m = STATUS_META[status] || STATUS_META.UNREVIEWED;
  return <Chip cls={m.cls} title={m.code}>{m.short}</Chip>;
};

export const PhaseBadge = ({ phase }) => {
  const m = PHASE_META[phase] || PHASE_META.MOVE_IN_OPEN;
  return <Chip cls={m.cls} live={m.live} title={phase}>{m.label}</Chip>;
};

export const ZoneBadge = ({ zone }) => (
  <span className="inline-flex items-center rounded-full border border-sand bg-linen px-2.5 py-[3px] text-[11.5px] font-medium leading-4 text-walnut">{zone}</span>
);

// The SHA-256 fingerprint of a file. Click to copy the full value.
export function Seal({ sha, className = '' }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  if (!sha) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(sha);
      setCopied(true);
      toast('Fingerprint copied.', 'success');
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast(sha, 'info');
    }
  };
  return (
    <button type="button" onClick={copy} title={`SHA-256 ${sha} (click to copy)`} aria-label={`Copy fingerprint ${shortHash(sha)}`}
      className={`seal transition-[background-color,border-color] hover:border-sage hover:bg-[#DFEDE6] ${className}`}>
      {copied ? <Check size={12} aria-hidden /> : <Copy size={11} className="opacity-70" aria-hidden />}
      <span aria-hidden>sha256 · {shortHash(sha)}</span>
    </button>
  );
}

// ───────── media ─────────
// Resolves a storage path (or /seed/ path) to a URL, then shows the image or video.
// `zoom` makes a photo open full-screen when clicked.
export function MediaView({ path, type = 'image', alt = '', className = '', zoom = false }) {
  const [url, setUrl] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let live = true;
    setUrl(null);
    setError('');
    if (path) getMediaUrl(path).then((u) => live && setUrl(u)).catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [path]);
  if (!path) return <div className={`flex items-center justify-center rounded-md border border-dashed border-sand-strong bg-alabaster text-xs text-stone ${className}`}>No photo yet</div>;
  if (error) return <div className={`flex items-center justify-center rounded-md border border-brick/30 bg-brick-soft p-2 text-xs text-brick-hover ${className}`}>{error}</div>;
  if (!url) return <div className={`skeleton rounded-md ${className}`} />;
  if (type === 'video') return <video src={url} controls playsInline className={`rounded-md bg-ink ${className}`} />;
  const img = <img src={url} alt={alt} className={`animate-fade rounded-md object-cover ${className}`} />;
  if (!zoom) return img;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Enlarge photo${alt ? `: ${alt}` : ''}`} className="group/zoom relative block w-full cursor-zoom-in">
        {img}
        <span aria-hidden className="absolute bottom-2 right-2 z-[4] flex size-7 items-center justify-center rounded-md border border-sand bg-paper/95 text-ink opacity-0 transition-opacity group-hover/zoom:opacity-100 group-focus-visible/zoom:opacity-100"><Maximize2 size={14} /></span>
      </button>
      {open && <Lightbox url={url} alt={alt} onClose={() => setOpen(false)} />}
    </>
  );
}

// The innermost open overlay is the only one that reacts to Escape.
const overlays = [];
function useOverlay(onClose) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    const entry = {};
    overlays.push(entry);
    const onKey = (e) => {
      if (e.key !== 'Escape' || overlays[overlays.length - 1] !== entry) return;
      e.stopPropagation();
      ref.current();
    };
    window.addEventListener('keydown', onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      overlays.splice(overlays.indexOf(entry), 1);
      if (!overlays.length) document.body.style.overflow = overflow === 'hidden' ? '' : overflow;
    };
  }, []);
}

function Lightbox({ url, alt, onClose }) {
  useOverlay(onClose);
  return createPortal(
    <div className="no-print animate-fade fixed inset-0 z-[70] flex cursor-zoom-out items-center justify-center bg-[rgba(31,28,24,0.88)] p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Photo viewer" onClick={onClose}>
      <img src={url} alt={alt} className="animate-pop max-h-full max-w-full rounded-md" />
      <button type="button" onClick={onClose} aria-label="Close photo" className="btn btn-outline btn-icon absolute right-4 top-4"><X size={18} /></button>
    </div>,
    document.body,
  );
}

// An archival photo card: the photo on a crisp paper mat with a neutral surround, nothing laid over it, so wall
// scuffs and floor marks read exactly as shot. The caption (what and when) sits under the photo.
export function EvidenceFrame({ children, label, right, small = false, className = '' }) {
  return (
    <figure className={`m-0 rounded-xl border border-sand bg-paper ${small ? 'p-1' : 'p-1.5'} shadow-[var(--shadow-warm)] ${className}`}>
      <div className="relative isolate overflow-hidden rounded-lg bg-linen">{children}</div>
      {(label || right) && (
        <figcaption className={`flex items-center justify-between gap-2 px-1.5 font-mono text-[10.5px] text-stone ${small ? 'pt-1' : 'pb-0.5 pt-1.5'}`}>
          <span className="min-w-0 truncate">{label}</span>
          {right && <span className="shrink-0">{right}</span>}
        </figcaption>
      )}
    </figure>
  );
}

// Live ticking UTC clock: 2026-11-07 09:30:00 UTC.
export function HudClock({ className = '' }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return <time dateTime={now.toISOString()} className={`tabular-nums ${className}`}>{now.toISOString().slice(0, 19).replace('T', ' ')} UTC</time>;
}

// A value that slides in again whenever it changes (totals, counters).
export const Ticker = ({ value, className = '' }) => <span key={String(value)} className={`animate-tick inline-block ${className}`}>{value}</span>;

// Segmented control. `tabs` gives it tab semantics (comparator views); otherwise it is a group of toggles.
export function Segmented({ options, value, onChange, label, tabs = false, className = '' }) {
  return (
    <div className={`inline-flex rounded-lg border border-sand bg-linen p-0.5 text-[13px] ${className}`} role={tabs ? 'tablist' : 'group'} aria-label={label}>
      {options.map(([key, text, Icon]) => {
        const on = value === key;
        const state = tabs ? { role: 'tab', 'aria-selected': on } : { 'aria-pressed': on };
        return (
          <button key={key} type="button" {...state} onClick={() => onChange(key)}
            className={`tap flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-[background-color,color,box-shadow] duration-150 ${on ? 'bg-paper text-ink shadow-[0_1px_2px_rgba(31,28,24,0.12)]' : 'text-stone hover:text-ink'}`}>
            {Icon && <Icon size={14} aria-hidden />}{text}
          </button>
        );
      })}
    </div>
  );
}

// ───────── toasts ─────────
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((message, kind = 'info') => {
    const id = Math.random().toString(36).slice(2);
    const life = kind === 'error' ? 7000 : 3500;
    setToasts((t) => [...t, { id, message, kind, life }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), life);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="no-print pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col sm:bottom-5 items-center gap-2 px-4" aria-live="polite">
        {toasts.map((t) => {
          const bar = t.kind === 'error' ? 'bg-brick' : t.kind === 'success' ? 'bg-sage' : 'bg-sand-strong';
          return (
            <div key={t.id} className="animate-pop pointer-events-auto relative flex max-w-md items-start gap-2.5 overflow-hidden rounded-xl border border-sand bg-paper px-4 py-3 text-sm text-ink shadow-[var(--shadow-lift)]">
              {t.kind === 'error' ? <XCircle size={18} className="mt-0.5 shrink-0 text-brick" /> : <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-sage" />}
              <span>{t.message}</span>
              <button onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} aria-label="Dismiss" className="-mr-1 rounded p-0.5 text-stone transition-colors hover:text-ink"><X size={16} /></button>
              <span aria-hidden className={`absolute inset-x-0 bottom-0 h-0.5 origin-left ${bar}`} style={{ animation: `toast-life ${t.life}ms linear both` }} />
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

// ───────── modal ─────────
export function Modal({ title, onClose, children, wide = false, actions = null }) {
  const panel = useRef(null);
  useOverlay(onClose);
  useEffect(() => {
    const before = document.activeElement;
    panel.current?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);
  // Keep Tab inside the dialog while it is open.
  const trap = (e) => {
    if (e.key !== 'Tab' || !panel.current) return;
    const items = [...panel.current.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  // Rendered on <body>: a page that is animating in would otherwise trap a fixed overlay inside itself.
  return createPortal(
    <div className="no-print animate-fade fixed inset-0 z-50 flex items-end justify-center bg-[rgba(31,28,24,0.35)] p-0 backdrop-blur-[2px] sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title} onClick={onClose} onKeyDown={trap}>
      <div ref={panel} tabIndex={-1}
        className={`animate-pop max-h-[94vh] w-full overflow-y-auto rounded-t-2xl border border-sand bg-paper p-5 shadow-[var(--shadow-lift)] outline-none sm:rounded-2xl sm:p-7 ${wide ? 'sm:max-w-5xl' : 'sm:max-w-md'}`}
        onClick={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-start gap-3 border-b border-sand pb-4">
          <h2 className="min-w-0 flex-1 text-xl leading-snug sm:text-2xl">{title}</h2>
          {actions}
          <button onClick={onClose} aria-label="Close" className="btn btn-ghost btn-icon -mr-1.5 -mt-1 size-8 text-muted-foreground"><X size={19} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

// A small copy-to-clipboard text button.
export function CopyButton({ text, label = 'Copy' }) {
  const toast = useToast();
  return (
    <button type="button" onClick={() => { navigator.clipboard?.writeText(text); toast('Copied.', 'success'); }}
      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-semibold text-clay transition-colors hover:bg-clay-soft hover:text-clay-hover">
      <Copy size={13} aria-hidden /> {label}
    </button>
  );
}
