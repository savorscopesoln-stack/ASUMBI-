/* Update 84: the scheme-of-work sub strand picker with a running tally of the term.
   The term's capacity (weeks × lessons or hours a week) is set first, in the document details. Every ticked
   sub strand adds its lessons (hours at a teacher training college). A sub strand that would go past the term
   cannot be ticked; the teacher is told how many are left and can add it with that number. When the total
   reaches the term exactly, the tally says so. A small tally also sits in the panel's sticky top bar
   (nothing is pinned to the bottom of the screen). Used by Professional Documents (school) and Teacher Docs (public). */
import React, { useState } from "react";
import { CheckCircle2, AlertTriangle, Info } from "lucide-react";
import { Button } from "../dashboard/DashboardKit";
import { termTally, canTick, fillInOrder, maxForSub, subLessons, unitText } from "./profDocsUtil";

export const TERM_FIT_CSS = `
.tf-tally { margin: 10px 0 8px; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--border); font-size: 13px; }
.tf-tally.is-full { border-color: var(--success); }
.tf-tally.is-over { border-color: var(--danger); }
.tf-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.tf-head b { font-weight: 600; }
.tf-bar { height: 6px; border-radius: 4px; background: var(--border); overflow: hidden; margin: 8px 0 4px; }
.tf-bar > span { display: block; height: 100%; background: var(--accent-2); transition: width .2s; }
.tf-tally.is-full .tf-bar > span { background: var(--success); }
.tf-tally.is-over .tf-bar > span { background: var(--danger); }
.tf-notice { display: flex; align-items: flex-start; gap: 8px; flex-wrap: wrap; margin-top: 6px; color: var(--text-muted); }
.tf-rev { display: flex; align-items: center; gap: 8px; margin-top: 6px; }
.tf-cap { display: flex; align-items: center; gap: 8px; margin: 8px 0 0; font-size: 13px; }
.pd-sub.is-off { opacity: .6; }
.tf-inline { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: -2px 0 2px 26px; font-size: 12.5px; color: var(--text-muted); }
.tf-chip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--border); font-size: 12.5px; white-space: nowrap; }
.tf-chip.is-full { border-color: var(--success); color: var(--success); }
.tf-chip.is-over { border-color: var(--danger); color: var(--danger); }
`;

/** The capacity line under the document details: "Term 1 holds 39 lessons (13 teaching weeks × 3)." */
export function TermCapacity({ have, hours, lessonWord, termLabel, perWeek }) {
  if (!have) return <p className="tf-cap" data-guide="term-capacity" style={{ color: "var(--danger)" }}><AlertTriangle size={15} /> Enter the weeks and the {hours ? "hours" : `${lessonWord}s`} per week: this {termLabel.toLowerCase()} has no time yet.</p>;
  const tw = perWeek ? Math.round(have / perWeek) : 0;
  return <p className="tf-cap" data-guide="term-capacity"><Info size={15} /> <span><b>{termLabel} holds {unitText(have, hours, lessonWord)}</b>{tw ? ` (${tw} teaching week${tw === 1 ? "" : "s"} × ${perWeek})` : ""}. The {hours ? "hours" : `${lessonWord}s`} you pick next must add up to exactly this.</span></p>;
}

/** The tally in the panel's sticky top bar, always in view while ticking: "34 of 39 lessons". */
export function TallyChip({ need, have, hours, lessonWord }) {
  if (!have) return null;
  const full = need === have; const over = need > have;
  return (
    <span className={`tf-chip${full ? " is-full" : ""}${over ? " is-over" : ""}`} title={full ? "The term is full" : over ? "More than the term holds" : `${have - need} left`}>
      {full ? <CheckCircle2 size={14} /> : over ? <AlertTriangle size={14} /> : <Info size={14} />}
      {need} of {unitText(have, hours, lessonWord)}{full ? " · full" : over ? ` · ${need - have} too many` : ""}
    </span>
  );
}

/** Running total + the notice + the "use what is left for revision" choice. */
export function TermTally({ need, have, hours, lessonWord, termWord, revision, onRevision, notice, onFix }) {
  const full = have > 0 && need === have;
  const over = need > have;
  const left = have - need;
  const u = (n) => unitText(n, hours, lessonWord);
  const pct = have ? Math.min(100, Math.round((need / have) * 100)) : 0;
  return (
    <div className={`tf-tally${full ? " is-full" : ""}${over ? " is-over" : ""}`} role="status" aria-live="polite" data-guide="term-tally">
      <div className="tf-head">
        {full ? <CheckCircle2 size={16} color="var(--success)" /> : over ? <AlertTriangle size={16} color="var(--danger)" /> : <Info size={16} />}
        {full && <span><b>The {termWord.toLowerCase()} is full: {need} of {u(have)}.</b> You can prepare it now.</span>}
        {over && <span><b>{u(need - have)} too many: {need} of {u(have)}.</b> Untick a sub strand or lower its number.</span>}
        {!full && !over && <span><b>{need} of {u(have)} chosen</b> · {u(left)} left</span>}
      </div>
      <div className="tf-bar"><span style={{ width: `${over ? 100 : pct}%` }} /></div>
      {notice && (
        <div className="tf-notice">
          <AlertTriangle size={15} color="var(--warning)" /><span style={{ flex: 1 }}>{notice.text}</span>
          {notice.fix && onFix && <Button size="sm" onClick={() => onFix(notice.fix)}>Add it with {u(notice.fix.lessons)}</Button>}
        </div>
      )}
      {!full && !over && need > 0 && onRevision && (
        <label className="tf-rev">
          <input type="checkbox" checked={!!revision} onChange={(e) => onRevision(e.target.checked)} />
          <span>Use the {u(left)} left for revision and catch-up</span>
        </label>
      )}
    </div>
  );
}

/**
 * Strands with their sub strands to tick, the lessons box on each, and the tally.
 * State lives in the parent (it is sent to the generator): chosen (Set of sub numbers), override ({no: lessons}).
 */
export function SubStrandPicker({ design, chosen, setChosen, override, setOverride, have, hours, lessonWord, subWord, termWord, revision, setRevision, onChange }) {
  const [notice, setNotice] = useState(null);
  const u = (n) => unitText(n, hours, lessonWord);
  const sw = String(subWord || "sub strand").toLowerCase();
  const t = termTally({ design, chosen, override, weeks: 20, perWeek: 15 });
  const tally = { need: t.need, have };
  const changed = () => { if (onChange) onChange(); };

  const toggle = (sb) => {
    const no = String(sb.no);
    changed();
    if (chosen.has(no)) {
      const n = new Set(chosen); n.delete(no); setChosen(n); setNotice(null); return;
    }
    const c = canTick({ design, chosen, override, no, have });
    if (!c.ok) {
      setNotice(c.left > 0
        ? { at: no, text: `${sb.no} ${sb.name} takes ${u(c.lessons)}, but only ${u(c.left)} ${c.left === 1 ? "is" : "are"} left in this ${termWord.toLowerCase()}. Add it with fewer, or untick another ${sw}.`, fix: { no, lessons: c.left } }
        : { at: no, text: `The ${termWord.toLowerCase()} is already full (${u(have)}). Untick a ${sw} first, or lower one's number.` });
      return;
    }
    const n = new Set(chosen); n.add(no); setChosen(n);
    const left = c.left - c.lessons;
    setNotice(left === 0 ? { at: no, text: `The ${termWord.toLowerCase()} is now full. You cannot add more ${sw}s unless you untick one.` } : null);
    if (left === 0 && setRevision) setRevision(false);
  };
  const fix = ({ no, lessons }) => {
    changed();
    setOverride({ ...override, [no]: lessons });
    const n = new Set(chosen); n.add(String(no)); setChosen(n);
    setNotice({ at: String(no), text: `Added with ${u(lessons)}. The ${termWord.toLowerCase()} is now full.` });
    if (setRevision) setRevision(false);
  };
  const setLessons = (sb, raw) => {
    changed();
    const no = String(sb.no);
    let v = Math.max(1, Math.min(60, Number(raw) || 1));
    if (chosen.has(no)) {
      const max = maxForSub({ design, chosen, override, no, have });
      if (v > max) {
        setNotice({ at: no, text: `Only ${u(max)} fit for ${sb.no} ${sb.name} in this ${termWord.toLowerCase()}, so it is set to ${max}.` });
        v = max;
      } else setNotice(null);
    }
    setOverride({ ...override, [sb.no]: v });
  };
  const fill = () => {
    changed();
    const f = fillInOrder({ design, override, have });
    setChosen(f.chosen);
    const left = have - f.used;
    if (!f.next) setNotice(left > 0 ? { text: `All ${sw}s are ticked (${u(f.used)}); ${u(left)} ${left === 1 ? "is" : "are"} still free. Raise some numbers, or use them for revision.` } : { text: `All ${sw}s are ticked and the ${termWord.toLowerCase()} is full.` });
    else if (left === 0) setNotice({ text: `Ticked in teaching order until the ${termWord.toLowerCase()} was full. ${f.next.no} ${f.next.name} and the rest go to the next ${termWord.toLowerCase()}.` });
    else setNotice({ text: `Ticked in teaching order up to ${u(f.used)}. ${f.next.no} ${f.next.name} takes ${u(f.nextLessons)} but only ${u(left)} ${left === 1 ? "is" : "are"} left.`, fix: { no: String(f.next.no), lessons: left } });
  };
  const clear = () => { changed(); setChosen(new Set()); setNotice(null); };

  const rowNotice = notice && notice.at ? notice : null;
  return (
    <>
      <TermTally need={tally.need} have={have} hours={hours} lessonWord={lessonWord} termWord={termWord}
        revision={revision} onRevision={setRevision ? (v) => { changed(); setRevision(v); } : null} notice={rowNotice ? null : notice} onFix={fix} />
      <div className="pd-actions" style={{ margin: "6px 0" }}>
        <Button size="sm" data-guide="term-fill" onClick={fill}>Fill the {termWord.toLowerCase()} in order</Button>
        <Button size="sm" onClick={clear}>Clear</Button>
      </div>
      {design.strands.map((s) => (
        <div key={s.no}>
          <div className="pd-strand">{s.no} {s.name}</div>
          <div className="pd-subs">
            {s.subs.map((sb) => {
              const on = chosen.has(String(sb.no));
              const fits = on || subLessons(sb, override) <= have - tally.need;
              const here = rowNotice && rowNotice.at === String(sb.no);
              return (
                <React.Fragment key={sb.no}>
                <div className={`pd-sub${fits ? "" : " is-off"}`}>
                  <input type="checkbox" checked={on} onChange={() => toggle(sb)} aria-label={`${sb.no} ${sb.name}`} />
                  <span style={{ flex: 1 }}>{sb.no} {sb.name} <span className="pd-muted">· {(sb.slo || []).length} outcomes{design.system === "cambridge" && sb.syllabusReference ? ` · syllabus ref. ${sb.syllabusReference}` : ""}{design.system === "cambridge" && sb.source?.pages?.length ? ` · PDF p. ${sb.source.pages.join(", ")}` : ""}{fits ? "" : " · does not fit"}</span></span>
                  <input type="number" className="dc-input" min={1} max={60} value={override[sb.no] ?? sb.lessons ?? 2} onChange={(e) => setLessons(sb, e.target.value)} aria-label={`${hours ? "Hours" : "Lessons"} for ${sb.name}`} />
                  <span className="pd-muted">{hours ? "hours" : `${lessonWord}s`}</span>
                </div>
                {here && (
                  <div className="tf-inline" role="alert">
                    <AlertTriangle size={14} color="var(--warning)" /><span style={{ flex: 1 }}>{rowNotice.text}</span>
                    {rowNotice.fix && <Button size="sm" onClick={() => fix(rowNotice.fix)}>Add it with {u(rowNotice.fix.lessons)}</Button>}
                  </div>
                )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      ))}
    </>
  );
}
