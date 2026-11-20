import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowRight, Camera, Check, ChevronDown, Fingerprint, Lock, Menu, Pencil, QrCode, RotateCcw, Scale,
  ShieldAlert, ShieldCheck, Sparkles, UserCheck, X,
} from 'lucide-react';
import { useAuth } from '../auth/AuthProvider.jsx';
import { EvidenceMarker, Logo, Reveal } from '../components/brand.jsx';
import HashStrip, { sha256Of } from '../components/HashStrip.jsx';
import Wipe from '../components/Wipe.jsx';
import { homeFor } from '../lib/rules.js';

// Marketing front door, in the warm "home ledger" style. Every claim here is true of this app, and every demo
// is the real mechanism in miniature: the wipe is the admin comparator, the fingerprints are real SHA-256
// values computed in your browser from the real photo.

const NAV = [
  { id: 'how-it-works', label: 'How it works' },
  { id: 'evidence', label: 'Evidence' },
  { id: 'nemotron', label: 'Nemotron' },
  { id: 'faq', label: 'FAQ' },
];
const NAV_IDS = NAV.map((n) => n.id);

const FAQS = [
  { q: 'Can a student upload an old photo from their camera roll?', a: 'No. There is no file picker: photos come from the live camera inside the page, each one is stamped with the room, the item and the time, and the database records when it arrived.' },
  { q: 'Can housing change the evidence after a student submits?', a: 'No. Once an inspection is locked, the database itself rejects edits to the photos, notes and timestamps, from students and admins alike. Every file also gets a SHA-256 fingerprint, so any change would show up.' },
  { q: 'Does the AI decide who pays?', a: 'No. Nemotron suggests a status for each item and explains why. The amount comes from a fixed fee schedule in code, and a housing admin approves every decision. Low-confidence calls are marked for a human.' },
  { q: 'What if a student disagrees with a charge?', a: 'They tap “Dispute this charge” and explain why. Nemotron prepares an evidence brief with both timestamps, and housing resolves it with a written comment the student can see.' },
  { q: 'Is the report legally binding?', a: 'WalkThru does not replace a lease or the school’s room condition form. It gives both sides an organized, timestamped record to attach to those forms and to any appeal.' },
];

// The three spots on the move-out photo where the blinds are damaged (percent of the 16:10 frame).
const MARKERS = [{ n: 1, x: 31, y: 26 }, { n: 2, x: 56, y: 37 }, { n: 3, x: 70, y: 62 }];

const origin = () => (typeof window === 'undefined' ? '' : window.location.origin);

// Which section is on screen, for the header.
function useActiveSection(ids) {
  const [active, setActive] = useState('');
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      let next = '';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.35) next = id;
      }
      setActive(next);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(frame); };
  }, [ids]);
  return active;
}

// Real SHA-256 of a served file ('' while computing or where the browser can't hash).
function useSha(url) {
  const [sha, setSha] = useState('');
  useEffect(() => {
    let live = true;
    sha256Of(url).then((v) => live && setSha(v)).catch(() => {});
    return () => { live = false; };
  }, [url]);
  return sha;
}

function SiteHeader() {
  const { profile, mfaVerified } = useAuth();
  const [open, setOpen] = useState(false);
  const active = useActiveSection(NAV_IDS);
  const signedIn = profile && mfaVerified;
  const home = signedIn ? homeFor(profile) : '/login';

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-sand bg-alabaster/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
        <Logo />
        <nav className="hidden items-center gap-1 whitespace-nowrap text-[14px] font-medium lg:flex" aria-label="Sections">
          {NAV.map((l) => (
            <a key={l.id} href={`#${l.id}`} aria-current={active === l.id ? 'true' : undefined}
              className={`rounded-lg px-3 py-2 transition-colors duration-150 ${active === l.id ? 'bg-clay-soft text-clay-hover' : 'text-walnut hover:bg-linen hover:text-ink'}`}>{l.label}</a>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          {!signedIn && <Link to="/login" className="btn btn-ghost">Sign in</Link>}
          <Link to={home} className="btn btn-primary">{signedIn ? <>Open the app <ArrowRight className="size-4" /></> : 'Try the demo'}</Link>
        </div>
        <button className="btn btn-ghost btn-icon lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen((o) => !o)}>
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open && (
        <nav id="site-menu" className="animate-fade border-t border-sand bg-alabaster lg:hidden" aria-label="Sections">
          <div className="mx-auto flex max-w-7xl flex-col gap-1 px-5 py-4">
            {NAV.map((l) => (
              <a key={l.id} href={`#${l.id}`} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-lg font-semibold text-ink transition-colors hover:bg-linen">{l.label}</a>
            ))}
            <div className="mt-3 grid grid-cols-2 gap-2">
              {!signedIn && <Link to="/login" className="btn btn-outline btn-lg">Sign in</Link>}
              <Link to={home} className={`btn btn-primary btn-lg ${signedIn ? 'col-span-2' : ''}`}>{signedIn ? 'Open the app' : 'Try the demo'}</Link>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}

// The hero exhibit: one page from a room's dossier. Drag the divider, exactly as housing does.
function Dossier() {
  const [touched, setTouched] = useState(false);
  const inSha = useSha('/landing/move-in.jpg');
  const outSha = useSha('/landing/move-out.jpg');
  return (
    <article className="mx-auto w-full max-w-xl rounded-2xl border border-sand bg-paper p-3 shadow-lift sm:p-4 lg:mr-0">
      <header className="flex items-center justify-between gap-3 px-1 pb-3">
        <div className="min-w-0">
          <p className="kicker">Room dossier · Founders Hall</p>
          <p className="truncate font-heading text-lg font-semibold">Room 304-B · Window blinds</p>
        </div>
        <span className="seal shrink-0"><Lock className="size-3" aria-hidden /> Locked</span>
      </header>
      <div className="relative">
        <Wipe beforeUrl="/landing/move-in.jpg" afterUrl="/landing/move-out.jpg" beforeAlt="Move-in photo: window blinds, intact" afterAlt="Move-out photo: window blinds, slats broken"
          beforeLabel="Move-in · Aug 18" afterLabel="Move-out · Nov 7" label="Compare the move-in and move-out photo" initial={46}
          aspect="aspect-[16/10]" markers={MARKERS} autoplay onMove={() => setTouched(true)} />
        {!touched && <p className="pointer-events-none absolute inset-x-0 bottom-3 z-[7] text-center"><span className="rounded-full bg-paper/95 px-3 py-1 text-[12px] font-semibold text-ink shadow-[0_1px_3px_rgba(31,28,24,0.18)]">Drag to compare</span></p>}
      </div>
      <dl className="grid grid-cols-2 gap-3 px-1 pt-3 text-[12px]">
        {[['Move-in', inSha], ['Move-out', outSha]].map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-stone">{k} fingerprint</dt>
            <dd className="mt-1 truncate font-mono text-[11.5px] text-walnut" title={v || undefined}>{v ? `sha256 · ${v.slice(0, 12)}…` : 'computing…'}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 rounded-xl border-[1.5px] border-dashed border-walnut/35 bg-alabaster p-3.5">
        <p className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-ink"><Sparkles className="size-4 text-clay" aria-hidden /> Nemotron proposes
          <span className="chip ml-auto border-brick/25 bg-brick-soft text-brick-hover">New damage · billable</span>
        </p>
        <ol className="mt-2 space-y-1 text-[13.5px] leading-relaxed text-walnut">
          {['Top slats bent at the cord', 'Two slats snapped mid-span', 'Lower slat cracked near the wand'].map((t, i) => (
            <li key={t} className="flex items-start gap-2"><EvidenceMarker n={i + 1} className="mt-0.5 text-[11px]" /> {t}</li>
          ))}
        </ol>
        <p className="mt-2 text-[13px] text-stone">Priced at <b className="font-mono text-ink">$45.00</b> by the fee schedule. Housing makes the decision.</p>
      </div>
    </article>
  );
}

// ───────── How it works: three stages you can operate ─────────
function StageScan() {
  const url = `${origin()}/inspect/FH-210A`;
  return (
    <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr]">
      <div className="mx-auto w-48 -rotate-[1.5deg] rounded-xl border border-sand bg-white p-4 text-center shadow-lift">
        <p className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-stone">University Housing</p>
        <p className="font-heading text-[16px] font-semibold">Door Check-In</p>
        <div className="relative mx-auto my-2 w-fit overflow-hidden">
          <QRCodeSVG value={url} size={132} level="M" marginSize={1} fgColor="#1F1C18" title="QR code for room FH-210A" />
        </div>
        <p className="font-mono text-[10px] text-walnut">Founders Hall · 210-A</p>
      </div>
      <div className="mx-auto w-full max-w-64 rounded-2xl border border-sand bg-paper p-3 shadow-warm">
        <p className="truncate rounded-lg bg-linen px-2 py-1 text-center font-mono text-[11px] text-walnut">/inspect/<span className="text-clay-hover">FH-210A</span></p>
        <p className="mt-3 font-heading text-[16px] font-semibold">Room 210-A</p>
        <ul className="mt-2 space-y-1.5 text-[13px] text-walnut">
          {['Main door & lock', 'Study desk', 'Window blinds', 'Sink & mirror'].map((n) => (
            <li key={n} className="flex items-center gap-2"><span className="size-3.5 rounded-full border border-sand-strong" aria-hidden />{n}</li>
          ))}
        </ul>
        <Link to="/login?next=/inspect/FH-210A" className="btn btn-primary btn-sm mt-3 w-full">Open this checklist <ArrowRight className="size-3.5" /></Link>
      </div>
    </div>
  );
}

function StageShoot() {
  const [state, setState] = useState('live'); // live → held → locked
  const [flash, setFlash] = useState(0);
  const [denied, setDenied] = useState(0);
  const shoot = () => { setFlash((f) => f + 1); setState('held'); };
  return (
    <div className="mx-auto w-full max-w-md">
      <div key={denied} className={`relative overflow-hidden rounded-xl border bg-ink ${state === 'locked' ? 'border-sage/50' : 'border-sand'} ${denied ? 'animate-shake' : ''}`}>
        <img src="/landing/move-in.jpg" alt="Window blinds seen through the camera" className="aspect-[16/10] w-full object-cover" />
        <span className="pointer-events-none absolute left-3 top-3 z-[4] flex items-center gap-1.5 rounded-full bg-paper/95 px-2.5 py-0.5 text-[11px] font-semibold text-ink shadow-[0_1px_3px_rgba(31,28,24,0.18)]">
          {state === 'live' && <><span className="size-1.5 rounded-full bg-brick" aria-hidden /> Live camera</>}
          {state === 'held' && <><Camera className="size-3 text-clay" aria-hidden /> Captured</>}
          {state === 'locked' && <><Lock className="size-3 text-sage" aria-hidden /> Locked</>}
        </span>
        {flash > 0 && <span key={flash} aria-hidden className="animate-shutter pointer-events-none absolute inset-0 z-[5] bg-white opacity-0" />}
        {state === 'live' && (
          <button type="button" onClick={shoot} aria-label="Take the photo" className="group absolute bottom-3 left-1/2 z-[6] flex size-14 -translate-x-1/2 items-center justify-center rounded-full border-[3px] border-white bg-white/20 shadow-[0_2px_10px_rgba(31,28,24,0.3)] transition-transform active:scale-90">
            <span className="size-10 rounded-full bg-white transition-colors group-hover:bg-clay-soft" />
          </button>
        )}
      </div>
      <div className="mt-3 min-h-[5.5rem]" aria-live="polite">
        {state === 'live' && <p className="text-sm text-walnut">Press the shutter. There is no upload button: the photo can only come from the live camera.</p>}
        {state === 'held' && (
          <div className="animate-rise flex flex-wrap items-center gap-2">
            <span className="seal"><Fingerprint className="size-3" aria-hidden /> sha256 · 3f9a1c07</span>
            <span className="text-[12.5px] text-stone">stamped by the server clock</span>
            <button type="button" onClick={() => setState('locked')} className="btn btn-primary btn-sm ml-auto"><Lock className="size-3.5" /> Lock &amp; submit</button>
          </div>
        )}
        {state === 'locked' && (
          <div className="animate-rise space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setDenied((d) => d + 1)} className="btn btn-outline btn-sm"><Pencil className="size-3.5" /> Try to edit it</button>
              <button type="button" onClick={() => { setState('live'); setDenied(0); }} className="btn btn-ghost btn-sm"><RotateCcw className="size-3.5" /> Start over</button>
            </div>
            {denied > 0
              ? <p key={denied} className="animate-rise rounded-lg border border-brick/25 bg-brick-soft px-3 py-2 text-sm text-brick-hover"><b>Rejected by the database.</b> Locked evidence cannot be edited, by the student or by housing.</p>
              : <p className="text-sm text-walnut">Locked. From here on, nobody can change the photo, the note or the time.</p>}
          </div>
        )}
      </div>
    </div>
  );
}

function StageReview() {
  const [decision, setDecision] = useState(null); // null | 'billable' | 'waived'
  return (
    <div className="mx-auto w-full max-w-md space-y-3">
      <div className="rounded-xl border-[1.5px] border-dashed border-walnut/35 bg-paper p-4">
        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold"><Sparkles className="size-4 text-clay" aria-hidden /> Nemotron proposes
          <span className="chip ml-auto border-brick/25 bg-brick-soft text-brick-hover">New damage · billable</span>
        </p>
        <p className="mt-2 text-sm leading-relaxed text-walnut">Two bottom slats are snapped. They are intact in the move-in photo. 92% confident.</p>
        <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-lg bg-alabaster p-3 text-[12.5px]">
          <dt className="text-stone">Fee schedule, window blinds</dt><dd className="text-right font-mono">$45.00</dd>
          <dt className="text-stone">Severity, moderate</dt><dd className="text-right font-mono">× 1.0</dd>
          <dt className="border-t border-sand pt-1 font-semibold text-ink">Computed by code, not the model</dt><dd className="border-t border-sand pt-1 text-right font-mono font-semibold text-brick-hover">$45.00</dd>
        </dl>
      </div>
      <div className="rounded-xl border border-sand bg-paper p-4 shadow-warm" aria-live="polite">
        <p className="flex items-center gap-2 text-sm font-semibold"><UserCheck className="size-4 text-sage" aria-hidden /> Housing decides</p>
        {decision === null ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => setDecision('billable')} className="btn btn-tone-rose btn-sm">Approve $45.00</button>
            <button type="button" onClick={() => setDecision('waived')} className="btn btn-tone-cyan btn-sm">Waive it</button>
          </div>
        ) : (
          <p className="animate-rise mt-3 flex flex-wrap items-center gap-2 text-sm">
            <Check className={`size-4 ${decision === 'billable' ? 'text-brick' : 'text-sage'}`} aria-hidden />
            <b>{decision === 'billable' ? 'Approved by housing: $45.00 billable.' : 'Waived by housing: no charge.'}</b>
            <button type="button" onClick={() => setDecision(null)} className="btn btn-ghost btn-sm ml-auto"><RotateCcw className="size-3.5" /> Undo</button>
          </p>
        )}
      </div>
    </div>
  );
}

const STEPS = [
  { icon: QrCode, title: 'Scan the door', body: 'Housing tapes a QR code to every door. Scanning it opens that room’s checklist on the student’s phone, no app to install.', Stage: StageScan },
  { icon: Camera, title: 'Photograph and lock', body: 'A guided live camera walks through each item. Lock & Submit stamps everything with server time, and from then on nobody can change it.', Stage: StageShoot },
  { icon: Scale, title: 'Review, then decide', body: 'At move-out an NVIDIA Nemotron agent compares every photo pair and proposes a status. A fee schedule sets the money; housing decides.', Stage: StageReview },
];

function HowItWorks() {
  const [step, setStep] = useState(0);
  const { Stage } = STEPS[step];
  return (
    <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-10">
      <ol className="space-y-2" role="tablist" aria-label="How it works">
        {STEPS.map((s, i) => {
          const on = i === step;
          return (
            <li key={s.title}>
              <button type="button" role="tab" aria-selected={on} aria-controls="how-panel" onClick={() => setStep(i)}
                className={`block w-full rounded-2xl border p-5 text-left transition-colors duration-200 ${on ? 'border-sand bg-paper shadow-warm' : 'border-transparent hover:bg-linen'}`}>
                <span className="flex items-center gap-3">
                  <span className={`flex size-9 shrink-0 items-center justify-center rounded-full font-heading text-[15px] font-semibold transition-colors ${on ? 'bg-clay text-white' : 'bg-linen text-walnut'}`}>{i + 1}</span>
                  <span className="font-heading text-xl font-semibold">{s.title}</span>
                  <s.icon className={`ml-auto size-5 shrink-0 ${on ? 'text-clay' : 'text-stone'}`} aria-hidden />
                </span>
                <span className="mt-2 block pl-12 leading-relaxed text-walnut">{s.body}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <div id="how-panel" role="tabpanel" aria-label={STEPS[step].title} className="flex min-h-[26rem] items-center rounded-2xl border border-sand bg-linen p-5 sm:p-8">
        <div key={step} className="animate-rise w-full"><Stage /></div>
      </div>
    </div>
  );
}

// ───────── Fingerprint lab: real SHA-256 of the real file, in your browser ─────────
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

function HashLine({ value, against }) {
  if (!value) return <span className="text-stone">computing…</span>;
  return (
    <span className="break-all">
      {value.match(/.{8}/g).map((group, g) => (
        <span key={g} className="mr-1.5 inline-block">
          {[...group].map((c, i) => {
            const changed = against && against[g * 8 + i] !== c;
            return <span key={i} className={changed ? 'font-semibold text-brick' : ''}>{c}</span>;
          })}
        </span>
      ))}
    </span>
  );
}

function FingerprintLab() {
  const [bytes, setBytes] = useState(null);
  const [original, setOriginal] = useState('');
  const [current, setCurrent] = useState('');
  const [tampered, setTampered] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      if (!globalThis.crypto?.subtle) throw new Error('no crypto');
      const buf = await (await fetch('/landing/move-out.jpg')).arrayBuffer();
      const sha = hex(await crypto.subtle.digest('SHA-256', buf));
      if (!live) return;
      setBytes(new Uint8Array(buf));
      setOriginal(sha);
      setCurrent(sha);
    })().catch(() => live && setFailed(true));
    return () => { live = false; };
  }, []);

  const toggle = async () => {
    if (!bytes) return;
    const next = !tampered;
    const copy = bytes.slice();
    if (next) copy[copy.length - 64] ^= 1; // one bit, in the image data
    setTampered(next);
    setCurrent('');
    setCurrent(hex(await crypto.subtle.digest('SHA-256', copy)));
  };

  const match = current && current === original;
  return (
    <div className={`rounded-2xl border bg-paper p-3 shadow-warm transition-colors duration-300 sm:p-4 ${tampered ? 'border-brick/40' : 'border-sand'}`}>
      <figure>
        <div className="overflow-hidden rounded-xl bg-linen">
          <img src="/landing/move-out.jpg" alt="Move-out photo of window blinds with broken slats" className="aspect-[16/9] w-full object-cover" />
        </div>
        <figcaption className="flex justify-between gap-3 px-1 pt-2 font-mono text-[11px] text-stone">
          <span>FH-304B · window blinds · move-out</span><span>{bytes ? `${(bytes.length / 1024).toFixed(0)} KB` : ''}</span>
        </figcaption>
      </figure>
      <div className="mt-3 space-y-3 border-t border-sand px-1 pt-3">
        {failed ? (
          <p className="text-sm text-walnut">Fingerprints are computed with your browser’s cryptography, which needs an https:// page.</p>
        ) : (
          <>
            <dl className="space-y-3 font-mono text-[11.5px] leading-relaxed text-walnut">
              <div>
                <dt className="kicker">Registered by the server at upload</dt>
                <dd className="mt-1"><HashStrip hex={original} height={22} /><span className="mt-1 block"><HashLine value={original} /></span></dd>
              </div>
              <div>
                <dt className="kicker">The file right now</dt>
                <dd className="mt-1" aria-live="polite"><HashStrip hex={current} against={original} height={22} /><span className="mt-1 block"><HashLine value={current} against={original} /></span></dd>
              </div>
            </dl>
            <div className="flex flex-wrap items-center gap-3 border-t border-sand pt-3">
              {current && (match
                ? <span key="ok" className="animate-tick seal py-1"><ShieldCheck className="size-3.5" aria-hidden /> Fingerprint matches upload</span>
                : <span key="bad" className="animate-tick chip border-brick/25 bg-brick-soft py-1 text-brick-hover"><ShieldAlert className="size-3.5" aria-hidden /> Mismatch: file changed since upload</span>)}
              <button type="button" onClick={toggle} disabled={!bytes} className={`btn btn-sm ml-auto ${tampered ? 'btn-outline' : 'btn-tone-rose'}`}>
                {tampered ? <><RotateCcw className="size-3.5" /> Put it back</> : <><Pencil className="size-3.5" /> Change one bit of the file</>}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ───────── The report: what a student or a parent actually receives ─────────
function Statement() {
  const rows = [
    ['Main door & lock', 'No change', '—', 'text-walnut'],
    ['Study desk', 'Pre-existing, waived', '$0.00', 'text-sage'],
    ['Window blinds', 'New damage', '$45.00', 'text-brick-hover'],
    ['Sink & mirror', 'Disputed, under review', '—', 'text-ochre-ink'],
  ];
  return (
    <article className="relative mx-auto w-full max-w-lg rounded-2xl border border-sand bg-paper p-6 shadow-lift sm:p-8">
      <header className="flex items-start justify-between gap-4 border-b border-sand pb-4">
        <div>
          <p className="kicker">Official inspection record</p>
          <p className="mt-1 font-heading text-xl font-semibold">Founders Hall · Room 304-B</p>
          <p className="mt-0.5 text-[13px] text-stone">Fall semester · move-in Aug 18 · move-out Nov 7</p>
        </div>
        <span className="rubber-stamp shrink-0 text-sage">Verified</span>
      </header>
      <table className="mt-4 w-full text-[13.5px]">
        <thead><tr className="text-left text-[12px] text-stone"><th className="pb-2 font-medium">Item</th><th className="pb-2 font-medium">Outcome</th><th className="pb-2 text-right font-medium">Charge</th></tr></thead>
        <tbody className="divide-y divide-sand">
          {rows.map(([item, outcome, fee, tone]) => (
            <tr key={item}><td className="py-2 pr-2 font-medium">{item}</td><td className={`py-2 pr-2 ${tone}`}>{outcome}</td><td className="py-2 text-right font-mono">{fee}</td></tr>
          ))}
        </tbody>
        <tfoot><tr className="border-t border-ink/70"><td colSpan={2} className="pt-3 font-semibold">Total charges</td><td className="pt-3 text-right font-mono font-semibold">$45.00</td></tr></tfoot>
      </table>
      <p className="mt-5 text-[12px] leading-relaxed text-stone">Every photo in this record carries a server timestamp and a SHA-256 fingerprint. Print it, attach it to the room condition form, or keep it for an appeal.</p>
    </article>
  );
}

function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <div className="mt-8 divide-y divide-sand border-y border-sand">
      {FAQS.map((f, i) => {
        const on = open === i;
        return (
          <div key={f.q}>
            <h3>
              <button type="button" aria-expanded={on} aria-controls={`faq-${i}`} onClick={() => setOpen(on ? -1 : i)}
                className="flex w-full items-center justify-between gap-4 py-5 text-left font-heading text-lg font-semibold transition-colors hover:text-clay-hover sm:text-xl">
                {f.q}
                <ChevronDown className={`size-5 shrink-0 transition-transform duration-200 ${on ? 'rotate-180 text-clay' : 'text-stone'}`} aria-hidden />
              </button>
            </h3>
            <div id={`faq-${i}`} className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${on ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
              <div className="overflow-hidden"><p className="max-w-[65ch] pb-5 leading-relaxed text-walnut">{f.a}</p></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const PROOFS = [
  [Lock, 'Locked by the database', 'After submit, Postgres rejects every edit to photos, notes and timestamps, from students and admins alike.'],
  [Fingerprint, 'Fingerprinted by the server', 'The server computes a SHA-256 hash of every file at upload. Housing’s screen re-hashes it and shows the match.'],
  [Camera, 'Live camera only', 'No camera-roll uploads. Each photo is taken in the page and stamped with room, item and time.'],
  [Scale, 'One-tap disputes', 'Students dispute a charge with a reason. Their locked move-in photo is attached automatically.'],
];

function ClosingQr() {
  const url = `${origin()}/login`;
  return (
    <div className="grid items-center gap-10 rounded-3xl border border-sand bg-linen px-6 py-12 sm:px-12 md:grid-cols-[1fr_auto] md:py-16">
      <div>
        <h2 className="display text-[clamp(2rem,4.4vw,3.4rem)]">Moving in soon? Document it today.</h2>
        <p className="mt-4 max-w-lg text-lg text-walnut">The best time to stop a fine is before you unpack your first box.</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link to="/login" className="btn btn-primary btn-xl"><ShieldCheck className="size-5" /> Try the demo</Link>
          <a href="#how-it-works" className="btn btn-outline btn-xl">See how it works</a>
        </div>
      </div>
      <figure className="mx-auto w-fit rotate-[1.5deg] rounded-2xl border border-sand bg-white p-4 text-center shadow-lift">
        <QRCodeSVG value={url} size={148} level="M" marginSize={1} fgColor="#1F1C18" title="QR code that opens the WalkThru demo" />
        <figcaption className="mt-2 text-[12px] font-medium text-walnut">Scan to open on your phone</figcaption>
      </figure>
    </div>
  );
}

export default function Landing() {
  return (
    <div className="flex min-h-screen flex-col bg-alabaster">
      <SiteHeader />
      <main className="relative flex-1 overflow-x-clip">
        {/* Hero */}
        <section className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-5 pb-20 pt-12 sm:px-8 md:pt-16 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
          <div className="animate-rise">
            <p className="kicker mb-5">Move-in and move-out proof for students</p>
            <h1 className="display text-[clamp(2.5rem,5.8vw,4.75rem)] leading-[1.02]">
              Don’t pay for damage you <em className="font-medium italic text-clay">didn’t do.</em>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-walnut sm:text-xl">
              Scan the QR code on your door, photograph each item, and lock it. After that, nobody can change it. Not even housing.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/login" className="btn btn-primary btn-xl">Try the demo <ArrowRight className="size-5" /></Link>
              <a href="#how-it-works" className="btn btn-outline btn-xl">See how it works</a>
            </div>
            <ul className="mt-9 flex flex-wrap gap-x-7 gap-y-2 text-[14px] text-walnut">
              <li className="flex items-center gap-2"><Check className="size-4 text-sage" aria-hidden /> Server-clock timestamps</li>
              <li className="flex items-center gap-2"><Check className="size-4 text-sage" aria-hidden /> SHA-256 per file</li>
              <li className="flex items-center gap-2"><Check className="size-4 text-sage" aria-hidden /> Reviewed by NVIDIA Nemotron</li>
            </ul>
          </div>
          <div className="animate-rise [animation-delay:140ms]"><Dossier /></div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-20 border-y border-sand bg-paper">
          <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8">
            <Reveal>
              <p className="kicker">How it works</p>
              <h2 className="display mt-2 max-w-3xl text-[clamp(1.9rem,4vw,3.1rem)]">Three steps. No surprise fines.</h2>
              <p className="mt-3 max-w-xl text-walnut">Each step below works. Press the shutter, lock it, then try to change it.</p>
            </Reveal>
            <HowItWorks />
          </div>
        </section>

        {/* Evidence */}
        <section id="evidence" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-20 sm:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
            <Reveal><FingerprintLab /></Reveal>
            <Reveal delay={120}>
              <p className="kicker">Evidence</p>
              <h2 className="display mt-2 text-[clamp(1.9rem,4vw,3.1rem)]">Evidence that holds up.</h2>
              <p className="mt-3 max-w-lg text-walnut">Those fingerprints are computed right now, in your browser, from that photo. Change a single bit and the whole value changes.</p>
              <dl className="mt-7 divide-y divide-sand border-y border-sand">
                {PROOFS.map(([Icon, title, body]) => (
                  <div key={title} className="flex gap-4 py-4">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sage-soft text-sage"><Icon className="size-5" aria-hidden /></span>
                    <div><dt className="font-semibold">{title}</dt><dd className="mt-0.5 text-walnut">{body}</dd></div>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>
        </section>

        {/* Nemotron: proposes, housing decides */}
        <section id="nemotron" className="scroll-mt-20 border-y border-sand bg-paper">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_1.05fr]">
            <Reveal>
              <p className="kicker">Powered by NVIDIA Nemotron</p>
              <h2 className="display mt-2 text-[clamp(1.9rem,4vw,3.1rem)]">The AI proposes. People decide.</h2>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-walnut">At move-out, Nemotron compares every photo pair, pulls the dispute evidence and drafts a summary. The fee schedule in code sets every amount, and a housing admin signs off on each one.</p>
              <ul className="mt-7 space-y-4 text-walnut">
                <li className="flex gap-3"><span className="mt-1 h-4 w-6 shrink-0 rounded border-[1.5px] border-dashed border-walnut/50" aria-hidden /><span><b className="text-ink">Dashed means proposed.</b> Anything the model suggests is drawn with a dashed edge, never a final decision.</span></li>
                <li className="flex gap-3"><span className="mt-1 h-4 w-6 shrink-0 rounded border border-sand-strong bg-paper shadow-warm" aria-hidden /><span><b className="text-ink">Solid means decided.</b> Only a person at housing turns a proposal into a charge or a waiver.</span></li>
                <li className="flex gap-3"><Camera className="mt-0.5 size-5 shrink-0 text-clay" aria-hidden /><span><b className="text-ink">A coach while you shoot.</b> After each photo it checks framing, light and focus, and suggests a retake if needed.</span></li>
              </ul>
            </Reveal>
            <Reveal delay={120}><Statement /></Reveal>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-4xl scroll-mt-20 px-5 py-20 sm:px-8">
          <Reveal><p className="kicker">FAQ</p><h2 className="display mt-2 text-[clamp(1.9rem,4vw,3.1rem)]">Questions, answered plainly.</h2></Reveal>
          <Faq />
        </section>

        <section className="mx-auto max-w-7xl px-5 pb-20 sm:px-8"><Reveal><ClosingQr /></Reveal></section>
      </main>

      <footer className="border-t border-sand bg-paper">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-5 py-8 sm:flex-row sm:items-center sm:px-8">
          <Logo />
          <p className="text-[13px] text-stone">Built at HackUTD 2026 · Powered by NVIDIA Nemotron</p>
        </div>
      </footer>
    </div>
  );
}
