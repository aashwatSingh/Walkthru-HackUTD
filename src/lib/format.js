export const fmtDateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '—';

export const fmtTime = (iso) => (iso ? new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '—');

export const money = (n) =>
  Number(n || 0).toLocaleString(undefined, { style: 'currency', currency: 'USD', minimumFractionDigits: 2 });

// Status chips: a coloured dot plus a plain-English label. `label` is also used by filters, charts and screen
// readers; `short` is what the chip shows; `code` is the machine name (shown as a tooltip).
// Colours: emerald = verified, cyan = waived with proof, rose = billable, amber = disputed, grey = not decided.
export const STATUS_META = {
  UNREVIEWED: { label: 'Unreviewed', short: 'Unreviewed', code: 'UNREVIEWED', cls: 'border-sand bg-paper text-stone', color: '#D9D0C3' },
  NO_CHANGE: { label: 'No change', short: 'No change', code: 'NO_CHANGE', cls: 'border-sand bg-linen text-walnut', color: '#8C8378' },
  PRE_EXISTING_DAMAGE: { label: 'Pre-existing (waived)', short: 'Pre-existing · waived', code: 'PRE_EXISTING_DAMAGE', cls: 'border-sage/25 bg-sage-soft text-sage', color: '#3A6B56' },
  NEW_DAMAGE_BILLABLE: { label: 'New damage (billable)', short: 'New damage · billable', code: 'NEW_DAMAGE_BILLABLE', cls: 'border-brick/25 bg-brick-soft text-brick-hover', color: '#B33A3A' },
  DISPUTE_UNDER_REVIEW: { label: 'Dispute under review', short: 'Disputed · in review', code: 'DISPUTE_UNDER_REVIEW', cls: 'border-ochre/30 bg-ochre-soft text-ochre-ink', color: '#B4741B' },
  NEEDS_HUMAN_REVIEW: { label: 'Needs human review', short: 'Needs a human', code: 'NEEDS_HUMAN_REVIEW', cls: 'border-dashed border-walnut/40 bg-paper text-walnut', color: '#A39B8F' },
};

// The four stops of an inspection, in order. `live` = a student can still add photos.
export const PHASES = ['MOVE_IN_OPEN', 'MOVE_IN_LOCKED', 'MOVE_OUT_OPEN', 'COMPLETED'];
export const PHASE_META = {
  MOVE_IN_OPEN: { label: 'Move-in open', step: 'Move-in', cls: 'border-clay/25 bg-clay-soft text-clay-hover', live: true },
  MOVE_IN_LOCKED: { label: 'Move-in locked', step: 'Locked', cls: 'border-sand bg-linen text-walnut' },
  MOVE_OUT_OPEN: { label: 'Move-out open', step: 'Move-out', cls: 'border-clay/25 bg-clay-soft text-clay-hover', live: true },
  COMPLETED: { label: 'Completed', step: 'Complete', cls: 'border-sage/25 bg-sage-soft text-sage' },
};

// 2026-11-07 09:30:00 UTC: the server-clock format used on evidence tags and logs.
export const fmtUtc = (iso) => (iso ? `${new Date(iso).toISOString().slice(0, 19).replace('T', ' ')} UTC` : '—');
export const fmtUtcShort = (iso) => (iso ? `${new Date(iso).toISOString().slice(0, 16).replace('T', ' ')}Z` : '—');

export const shortHash = (h) => (h ? h.slice(0, 8) : null);
