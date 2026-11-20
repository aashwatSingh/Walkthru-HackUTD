import { Check } from 'lucide-react';
import { PHASES, PHASE_META } from '../lib/format.js';

// Finished stops are sage, the current one is clay, the rest are linen.
const NOW = {
  MOVE_IN_OPEN: ['bg-clay', 'text-clay-hover'],
  MOVE_IN_LOCKED: ['bg-clay', 'text-clay-hover'],
  MOVE_OUT_OPEN: ['bg-clay', 'text-clay-hover'],
  COMPLETED: ['bg-sage', 'text-sage'],
};

// The four stops of an inspection, lit up to where this room is: move-in → locked → move-out → complete.
export default function PhaseTrack({ phase, compact = false, className = '' }) {
  const at = Math.max(0, PHASES.indexOf(phase));
  const [bar, ink] = NOW[phase] || NOW.MOVE_IN_OPEN;
  return (
    <ol className={`grid grid-cols-4 gap-1.5 ${className}`} aria-label={`Inspection progress: ${PHASE_META[phase]?.label || phase}`} title={PHASE_META[phase]?.label}>
      {PHASES.map((p, i) => {
        const done = i < at || phase === 'COMPLETED';
        const now = i === at && !done;
        return (
          <li key={p} aria-current={i === at ? 'step' : undefined} className="min-w-0">
            <span className={`block h-1.5 rounded-full transition-[background-color,box-shadow] duration-500 ${done ? 'bg-sage' : now ? bar : 'bg-linen'}`} />
            {!compact && (
              <span className={`mt-1.5 flex items-center gap-1 truncate text-[11.5px] font-medium ${done ? 'text-sage' : now ? ink : 'text-stone'}`}>
                {done && <Check size={11} aria-hidden />}
                {now && PHASE_META[p].live && <span className="live-dot bg-current" aria-hidden />}
                {PHASE_META[p].step}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
