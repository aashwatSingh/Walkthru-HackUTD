import { useState } from 'react';
import { Loader2, Lock } from 'lucide-react';
import { Modal, useToast } from '../components/ui.jsx';
import { submitForStudent } from '../lib/dbService.js';

const MIN = 10;

// Housing submits an open phase the student left unfinished. Without this, a student who never submits their
// move-out could not be charged, and their room could not be given to anyone else.
export default function SubmitForStudent({ unit, onClose, onDone }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const moveIn = unit.inspection_phase === 'MOVE_IN_OPEN';
  const phase = moveIn ? 'move-in' : 'move-out';
  const missing = unit.item_count === undefined ? null : unit.item_count - (moveIn ? unit.before_count : unit.after_count);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await submitForStudent(unit.id, reason);
      toast(`Submitted ${phase} for ${unit.unit_code}.`, 'success');
      await onDone();
      onClose();
    } catch (err) {
      toast(err.message, 'error');
      setBusy(false);
    }
  };

  return (
    <Modal title={`Submit ${phase} for ${unit.assigned_student_name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-soft">
          Use this when the student will not finish {unit.unit_code} themselves. It locks {phase} for good: they cannot add or change {phase} photos afterwards.
          {missing > 0 && <> <b className="text-warn">{missing} {missing === 1 ? 'item has' : 'items have'} no {phase} photo</b> and will stay without one.</>}
          {!moveIn && ' They can still dispute any charge.'}
        </p>
        <label className="label">Reason
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} required minLength={MIN} className="field mt-1.5" placeholder="e.g. Moved out on Nov 7 without submitting. Two emails sent." />
        </label>
        <p className="fact">The student sees this reason, and it is printed on the report.</p>
        <div className="flex gap-3">
          <button type="button" onClick={onClose} className="btn btn-outline btn-lg flex-1">Cancel</button>
          <button disabled={busy || reason.trim().length < MIN} className="btn btn-amber btn-lg flex-1">{busy ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />} {busy ? 'Submitting…' : `Submit ${phase}`}</button>
        </div>
      </form>
    </Modal>
  );
}
