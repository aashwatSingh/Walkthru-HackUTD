import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Link2, Printer, ShieldAlert } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider.jsx';
import AppShell from '../components/AppShell.jsx';
import { EvidenceFrame, MediaView, Spinner, StatusBadge } from '../components/ui.jsx';
import { getAiReviews, getAuditHead, getInspectionItems, getUnitByCode } from '../lib/dbService.js';
import { fmtUtc, money } from '../lib/format.js';
import { closedByHousing } from '../lib/rules.js';

// What housing did with Nemotron's suggestion. "Approved" only when the decision came after it and matches it.
function aiOutcome(item, saved) {
  const { suggested_status: status, suggested_fine: fine } = saved.result;
  if (item.condition_status === 'UNREVIEWED') return 'AI suggestion · not reviewed by housing yet';
  const approved = item.condition_status === status && Number(item.estimated_fine) === Number(fine || 0)
    && item.reviewed_at && Date.parse(item.reviewed_at) >= Date.parse(saved.created_at);
  return approved ? 'AI-assisted · admin-approved' : 'AI suggestion · housing decided separately';
}

// /report/:unitCode: a print-optimised record of the whole room. "Download PDF" = the browser's Save as PDF.
export default function ReportPage() {
  const { unitCode } = useParams();
  const { profile } = useAuth();
  const [unit, setUnit] = useState(undefined);
  const [items, setItems] = useState([]);
  const [ai, setAi] = useState({});
  const [chain, setChain] = useState(null); // { ok, entries, head }: the room's audit chain, where available

  useEffect(() => {
    (async () => {
      const u = await getUnitByCode(unitCode);
      setUnit(u);
      if (!u) return;
      const list = await getInspectionItems(u.id);
      setItems(list);
      getAuditHead(u.id).then(setChain).catch(() => {});
      if (profile.role === 'admin') setAi(await getAiReviews(list.map((i) => i.id)));
    })().catch(() => setUnit(null));
  }, [unitCode, profile.role]);

  if (unit === undefined) return <AppShell><Spinner label="Building report…" /></AppShell>;
  if (unit === null) return <AppShell><p className="mt-10 text-center text-muted-foreground">Report not available. This room isn't assigned to you.</p></AppShell>;

  const billable = items.filter((i) => i.condition_status === 'NEW_DAMAGE_BILLABLE').reduce((s, i) => s + Number(i.estimated_fine), 0);
  const waived = items.filter((i) => i.condition_status === 'PRE_EXISTING_DAMAGE').reduce((s, i) => s + Number(i.standard_charge), 0);

  return (
    <AppShell wide>
      <div className="no-print mx-auto mb-4 flex max-w-4xl flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">This record prints black on white. <span className="fact">Save as PDF from the print dialog.</span></p>
        <button onClick={() => window.print()} className="btn btn-primary btn-lg"><Printer size={18} /> Download PDF</button>
      </div>
      <article className="print-area panel mx-auto max-w-4xl space-y-5 p-5 sm:p-7 print:bg-white print:text-black">
        <header className="border-b border-line pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="kicker">WalkThru · Official inspection record</p>
            <p className="font-mono text-[12px] text-neon">{unit.unit_code}</p>
          </div>
          <h1 className="display mt-2 text-[26px]">{unit.building_name} · Room {unit.room_number}</h1>
          <p className="mt-1 text-sm text-soft">{unit.assigned_student_name} · <span className="font-mono text-xs">{unit.assigned_student_email}</span> · {unit.semester}</p>
          <p className="mt-1.5 font-mono text-[11px] text-soft">Move-in locked: <b>{fmtUtc(unit.move_in_locked_at)}</b> · Move-out locked: <b>{fmtUtc(unit.move_out_locked_at)}</b> (server time)</p>
          {closedByHousing(unit).map((c) => <p key={c.phase} className="mt-1.5 text-sm text-[#ffe3a1]"><b>{c.phase} was submitted by housing, not by the student:</b> {c.reason}</p>)}
        </header>

        {items.map((i) => {
          const saved = ai[i.id]?.DAMAGE_DIFF;
          const review = saved?.result;
          return (
            <section key={i.id} className="break-inside-avoid space-y-2.5 border-b border-line pb-5">
              <div className="flex flex-wrap items-center gap-2"><h2 className="text-[17px] font-bold">{i.step_order}. {i.item_name}</h2><span className="text-[12px] text-muted-foreground">{i.zone_category}</span><span className="ml-auto"><StatusBadge status={i.condition_status} /></span></div>
              <div className="grid grid-cols-2 gap-3">
                {['before', 'after'].map((p) => (
                  <figure key={p} className="min-w-0">
                    <EvidenceFrame small label={p === 'before' ? 'MOVE-IN' : 'MOVE-OUT'}>
                      <MediaView path={i[`${p}_media_path`]} type={i[`${p}_media_type`]} className="aspect-[4/3] w-full" alt={`${i.item_name}, ${p === 'before' ? 'move-in' : 'move-out'}`} zoom />
                    </EvidenceFrame>
                    <figcaption className="mt-1.5 font-mono text-[10.5px] text-soft">
                      <b className="font-sans text-xs">{p === 'before' ? 'Move-in' : 'Move-out'}</b> · {fmtUtc(i[`${p}_captured_at`])}
                      {/* the whole fingerprint: a printed copy of this page pins each file */}
                      {i[`${p}_sha256`] && <span className="mt-0.5 block break-all">SHA-256 <code className="text-neon">{i[`${p}_sha256`]}</code></span>}
                      {i[`${p}_notes`] && <span className="mt-0.5 block font-sans text-xs">“{i[`${p}_notes`]}”</span>}
                    </figcaption>
                  </figure>
                ))}
              </div>
              <p className="text-sm">
                {i.condition_status === 'NEW_DAMAGE_BILLABLE' && <>Charge: <b className="font-mono">{money(i.estimated_fine)}</b>. </>}
                {i.condition_status === 'PRE_EXISTING_DAMAGE' && <>Pre-existing; <span className="font-mono">{money(i.standard_charge)}</span> waived. </>}
                {i.admin_comments && <>Housing: {i.admin_comments}</>}
              </p>
              {i.dispute_reason && <p className="text-sm text-[#ffe3a1]">Student dispute (<span className="font-mono text-xs">{fmtUtc(i.disputed_at)}</span>): {i.dispute_reason}</p>}
              {review && !review.error && !review.skipped && <p className="text-xs italic text-muted-foreground">{aiOutcome(i, saved)}: Nemotron suggested “{review.suggested_status.replaceAll('_', ' ').toLowerCase()}” ({Math.round(review.confidence * 100)}% confidence). {review.rationale}</p>}
            </section>
          );
        })}

        <footer className="flex flex-wrap items-baseline gap-x-8 gap-y-2 text-sm">
          <p>Total charges: <b className="font-mono text-lg text-blush">{money(billable)}</b></p>
          <p>Waived (pre-existing): <b className="font-mono text-lg text-neon">{money(waived)}</b></p>
          <p className="fact ml-auto">Generated {fmtUtc(new Date().toISOString())}</p>
          {chain && (
            <p className={`basis-full break-all font-mono text-[10.5px] ${chain.ok ? 'text-soft' : 'text-blush'}`}>
              {chain.ok ? <Link2 size={12} className="mr-1 inline -mt-0.5" aria-hidden /> : <ShieldAlert size={12} className="mr-1 inline -mt-0.5" aria-hidden />}
              {chain.ok
                ? <>Change history: {chain.entries} entries, unbroken. Record seal <code className="text-neon">{chain.head}</code>. Keep this page: the seal changes if any earlier entry is ever altered.</>
                : <>Change history: the chain of {chain.entries} entries does not verify. An entry was altered after it was written.</>}
            </p>
          )}
        </footer>
      </article>
    </AppShell>
  );
}
