/* =========================================================================
   LIBRARY (update 93) — /library, page key "Library" (the librarian's account and the principal).
     Lend & return  scan the copy's QR sticker (or the book's ISBN barcode, or type the number), pick the
                    student (or type a staff name) and lend; or return. No late fines.
     On loan        open loans, overdue first; return, or mark lost / damaged (the librarian confirms, then the
                    replacement price goes to the student's fees).
     Catalogue      books and copies; add a book with N copies; print the QR sticker sheet (A4, 3 x 8).
     Clearance      graduation candidates with no books out can be cleared for the library.
     Settings       loan days and the most books a student may hold.
     Suggested      (update 99) set books, approved course books, story / activity / reference books for the school
                    type; tick and add them to the catalogue in one go.
     Free resources (update 99) free online story books, activities, past papers, open textbooks (links only).
   Backend: /api/library/* (routes/library.js, services/library/*).
========================================================================= */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Library as LibraryIcon, ScanLine, BookOpen, BookPlus, Plus, Save, ArrowLeft, RefreshCw, Search, Printer, Camera, X,
  Undo2, AlertTriangle, ListChecks, Settings, CheckCircle2, Pencil, BookMarked, Globe, Lightbulb,
} from "lucide-react";
import API from "../../api";
import { Screen, PageHeader, Toast, Panel, Button, Badge, Skeleton, EmptyState, MetricStrip, Tabs, ConfirmProvider, useConfirm } from "../../components/dashboard/DashboardKit";
import ExportButtons from "../../components/ExportButtons";
import CareStudentPicker from "../../components/care/CareStudentPicker";
import QrScanner from "../../components/attendance/QrScanner";
import { todayKe, addDays, fmtDay, CARE_CSS } from "../../components/care/careOptions";
import FreeShelf from "../../components/library/FreeShelf";
import SuggestedBooks from "../../components/library/SuggestedBooks";

const errText = (e, fallback) => e?.response?.data?.message || fallback;
const kes = (n) => (n === null || n === undefined ? "—" : `KES ${Number(n).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`);
const COPY_TONE = { in: "success", out: "info", lost: "danger", damaged: "warning", withdrawn: undefined };
const CATEGORIES = [["textbook", "Textbook"], ["reader", "Set book / reader"], ["reference", "Reference"], ["revision", "Revision book"], ["fiction", "Story book"], ["activity", "Activity book"], ["other", "Other"]];
const CONDITIONS = [["new", "New"], ["good", "Good"], ["fair", "Fair"], ["poor", "Poor"]];

const LIB_CSS = `
.lib-desk { display: grid; gap: 16px; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); align-items: start; }
@media (max-width: 1100px) { .lib-desk { grid-template-columns: minmax(0, 1fr); } }
.lib-code { display: flex; gap: 8px; flex-wrap: wrap; align-items: flex-end; }
.lib-code .dc-field { flex: 1 1 260px; }
.lib-found { display: flex; gap: 12px; align-items: flex-start; padding: 12px; border: 1px solid var(--border); border-radius: var(--radius-sm, 10px); background: var(--hover); }
.lib-found b { display: block; }
.lib-scan { max-width: 420px; }
.lib-log { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; font-size: 13.5px; }
.lib-log li { display: flex; gap: 8px; align-items: flex-start; }
.lib-filters { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 12px; }
`;

async function saveStickers(params, notify) {
  try {
    const r = await API.get("/library/stickers.pdf", { params, responseType: "blob", noCache: true });
    const url = URL.createObjectURL(r.data);
    const a = document.createElement("a");
    a.href = url; a.download = "library-stickers.pdf"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    notify("Sticker sheet downloaded. Print it on an A4 sheet of 24 labels (3 x 8).");
  } catch (e) {
    let msg = "Could not make the stickers.";
    try { if (e?.response?.data instanceof Blob) msg = JSON.parse(await e.response.data.text()).message || msg; } catch { /* not JSON */ }
    notify(msg, "error");
  }
}

/* The box where a copy is scanned or typed. Calls onCode(text). */
function CodeBox({ id, label, value, onChange, onCode, busy, autoFocus }) {
  const [camera, setCamera] = useState(false);
  const [key, setKey] = useState(0);
  const got = useCallback((text) => { setCamera(false); onChange(text); onCode(text); }, [onChange, onCode]);
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <form className="lib-code" onSubmit={(e) => { e.preventDefault(); if (value.trim()) onCode(value); }}>
        <label className="dc-field" htmlFor={id}><span className="dc-field-label">{label}</span>
          <input id={id} className="dc-input" value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} autoComplete="off"
            placeholder="LIB-00123, 123 or the ISBN" inputMode="text" /></label>
        <Button type="submit" Icon={Search} loading={busy} disabled={busy || !value.trim()}>Find</Button>
        <Button type="button" Icon={camera ? X : Camera} onClick={() => { setCamera((c) => !c); setKey((k) => k + 1); }}>{camera ? "Close camera" : "Scan"}</Button>
      </form>
      {camera && <div className="lib-scan"><QrScanner key={key} barcodes onResult={got} hint="Point at the QR sticker or the book's barcode" /></div>}
    </div>
  );
}

function FoundCard({ found }) {
  if (!found) return null;
  if (found.kind === "none") return <div className="dc-alert" role="alert"><AlertTriangle size={16} style={{ flexShrink: 0 }} /><span>{found.message}</span></div>;
  if (found.kind === "copy") {
    const c = found.copy;
    return (
      <div className="lib-found"><BookMarked size={20} />
        <div style={{ flex: 1, minWidth: 0 }}><b>{c.title}</b><span className="dc-muted" style={{ fontSize: 13 }}>{[c.accession_no, c.author].filter(Boolean).join(" · ")}</span></div>
        <Badge tone={COPY_TONE[c.status]}>{c.status_label}</Badge>
      </div>
    );
  }
  const t = found.title;
  return (
    <div className="lib-found"><BookOpen size={20} />
      <div style={{ flex: 1, minWidth: 0 }}><b>{t.title}</b><span className="dc-muted" style={{ fontSize: 13 }}>ISBN {t.isbn} · {t.on_shelf} of {t.copies} on the shelf</span></div>
      <Badge tone={t.on_shelf ? "success" : "warning"}>{t.on_shelf ? "Available" : "None on the shelf"}</Badge>
    </div>
  );
}

function StudentBooks({ student, tick }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    if (!student) return undefined;
    let alive = true;
    API.get(`/library/students/${student.id}`, { noCache: true }).then((r) => { if (alive) setData(r.data); }).catch(() => { if (alive) setData({ open: [] }); });
    return () => { alive = false; };
  }, [student, tick]);
  if (!student) return null;
  if (!data) return <Skeleton h={40} />;
  if (!data.open?.length) return <div className="dc-muted" style={{ fontSize: 13 }}>{student.name} has no library books.</div>;
  return (
    <div>
      <div className="dc-field-label" style={{ marginBottom: 6 }}>{student.name} has {data.open.length} book{data.open.length === 1 ? "" : "s"}</div>
      <ul className="lib-log">{data.open.map((l) => <li key={l.id}><BookMarked size={15} /><span>{l.title} ({l.accession_no}) · due {fmtDay(l.due_date)}{l.overdue ? <> · <Badge tone="danger">{l.days_overdue} days late</Badge></> : null}</span></li>)}</ul>
    </div>
  );
}

function Desk({ notify, settings, onChanged }) {
  const [mode, setMode] = useState("lend");
  const [code, setCode] = useState("");
  const [found, setFound] = useState(null);
  const [busy, setBusy] = useState(false);
  const [student, setStudent] = useState(null);
  const [staff, setStaff] = useState(false);
  const [staffName, setStaffName] = useState("");
  const [due, setDue] = useState(() => addDays(todayKe(), settings?.loan_days || 14));
  const [condition, setCondition] = useState("");
  const [choose, setChoose] = useState(null);
  const [log, setLog] = useState([]);
  const [tick, setTick] = useState(0);
  useEffect(() => { setDue(addDays(todayKe(), settings?.loan_days || 14)); }, [settings?.loan_days]);

  const look = useCallback(async (text) => {
    setChoose(null);
    try {
      const r = await API.get("/library/lookup", { params: { code: text }, noCache: true });
      setFound(r.data);
    } catch (e) { setFound({ kind: "none", message: errText(e, "Could not look up the book.") }); }
  }, []);
  const done = (msg) => {
    notify(msg);
    setLog((l) => [{ id: Date.now(), msg }, ...l].slice(0, 12));
    setCode(""); setFound(null); setChoose(null); setCondition(""); setTick((n) => n + 1); onChanged();
  };
  const lend = async () => {
    setBusy(true);
    try {
      const r = await API.post("/library/lend", { code, due_date: due, ...(staff ? { staff_name: staffName } : { student_id: student?.id }) });
      done(r.data?.message || "Lent.");
    } catch (e) { notify(errText(e, "Could not lend the book."), "error"); } finally { setBusy(false); }
  };
  const giveBack = async (loanId) => {
    setBusy(true);
    try {
      const r = await API.post("/library/return", { ...(loanId ? { loan_id: loanId } : { code }), condition: condition || undefined });
      done(r.data?.message || "Returned.");
    } catch (e) {
      if (e?.response?.status === 409 && e.response.data?.choose) setChoose(e.response.data.choose);
      else notify(errText(e, "Could not return the book."), "error");
    } finally { setBusy(false); }
  };
  const onCode = useCallback((text) => { look(text); }, [look]);
  const borrowerOk = staff ? staffName.trim().length >= 2 : !!student;
  const canLend = code.trim() && borrowerOk && due && !busy && (!found || found.kind !== "none");

  return (
    <div className="lib-desk">
      <Panel title={mode === "lend" ? "Lend a book" : "Return a book"} Icon={ScanLine}
        actions={<div className="care-choices" role="group" aria-label="Lend or return">
          <button type="button" className="care-choice" aria-pressed={mode === "lend"} onClick={() => { setMode("lend"); setChoose(null); }}>Lend</button>
          <button type="button" className="care-choice" aria-pressed={mode === "return"} onClick={() => { setMode("return"); setChoose(null); }}>Return</button>
        </div>}>
        <div style={{ display: "grid", gap: 14 }}>
          <CodeBox id="lib-code" label="Book (scan the sticker or the barcode, or type the number)" value={code} onChange={setCode} onCode={onCode} busy={busy} autoFocus />
          <FoundCard found={found} />
          {mode === "lend" ? (
            <>
              <div className="care-choices" role="group" aria-label="Borrower">
                <button type="button" className="care-choice" aria-pressed={!staff} onClick={() => setStaff(false)}>Student</button>
                <button type="button" className="care-choice" aria-pressed={staff} onClick={() => setStaff(true)}>Staff member</button>
              </div>
              {staff ? (
                <label className="dc-field" htmlFor="lib-staff"><span className="dc-field-label">Staff name</span>
                  <input id="lib-staff" className="dc-input" value={staffName} onChange={(e) => setStaffName(e.target.value)} maxLength={200} placeholder="e.g. Mr. J. Otieno" /></label>
              ) : (
                <CareStudentPicker id="lib-student" endpoint="/library/students" value={student} onChange={setStudent} />
              )}
              <div className="care-grid">
                <label className="dc-field" htmlFor="lib-due"><span className="dc-field-label">Due back</span>
                  <input id="lib-due" type="date" className="dc-input" min={todayKe()} value={due} onChange={(e) => setDue(e.target.value)} /></label>
              </div>
              <div><Button variant="primary" Icon={BookOpen} onClick={lend} loading={busy} disabled={!canLend}>Lend the book</Button></div>
            </>
          ) : (
            <>
              <div className="care-grid">
                <label className="dc-field" htmlFor="lib-cond"><span className="dc-field-label">Condition now (optional)</span>
                  <select id="lib-cond" className="dc-select" value={condition} onChange={(e) => setCondition(e.target.value)}>
                    <option value="">No change</option>{CONDITIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select></label>
              </div>
              {choose ? (
                <div>
                  <div className="dc-field-label" style={{ marginBottom: 6 }}>Several copies are out. Who is returning it?</div>
                  <ul className="lib-log">{choose.map((l) => (
                    <li key={l.id} style={{ alignItems: "center" }}><span style={{ flex: 1 }}><b>{l.borrower}</b> · {l.accession_no} · due {fmtDay(l.due_date)}</span>
                      <Button size="sm" Icon={Undo2} onClick={() => giveBack(l.id)} disabled={busy}>Return this</Button></li>
                  ))}</ul>
                </div>
              ) : (
                <div><Button variant="primary" Icon={Undo2} onClick={() => giveBack(null)} loading={busy} disabled={busy || !code.trim()}>Return the book</Button></div>
              )}
              <p className="dc-muted" style={{ margin: 0, fontSize: 13 }}>No late fines. A lost or damaged book is marked from the On loan tab.</p>
            </>
          )}
        </div>
      </Panel>
      <div style={{ display: "grid", gap: 16 }}>
        {mode === "lend" && !staff && student && <Panel title="This student's books" Icon={BookMarked}><StudentBooks student={student} tick={tick} /></Panel>}
        <Panel title="Done at this desk" Icon={CheckCircle2}>
          {log.length === 0 ? <div className="dc-muted" style={{ fontSize: 13 }}>Books you lend or take back appear here.</div>
            : <ul className="lib-log">{log.map((x) => <li key={x.id}><CheckCircle2 size={15} /><span>{x.msg}</span></li>)}</ul>}
        </Panel>
      </div>
    </div>
  );
}

function LostForm({ loan, notify, onDone, onCancel }) {
  const confirm = useConfirm();
  const student = loan.borrower_type === "student";
  const [kind, setKind] = useState("lost");
  const [amount, setAmount] = useState(loan.price === null || loan.price === undefined ? "" : String(loan.price));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const amt = Number(amount || 0);
    const ok = await confirm(student && amt > 0
      ? `Mark ${loan.title} (${loan.accession_no}) ${kind} and add ${kes(amt)} to ${loan.borrower}'s fees?`
      : `Mark ${loan.title} (${loan.accession_no}) ${kind}${student ? " with no charge" : ""}?`, { confirmLabel: student && amt > 0 ? "Mark and charge" : "Mark it", danger: true });
    if (!ok) return;
    setBusy(true);
    try {
      const r = await API.post(`/library/loans/${loan.id}/lost`, { kind, amount: student ? amount : 0, note, confirm: true });
      notify(r.data?.message || "Saved."); onDone();
    } catch (e) { notify(errText(e, "Could not mark the book."), "error"); } finally { setBusy(false); }
  };
  return (
    <Panel title={`Lost or damaged: ${loan.title}`} Icon={AlertTriangle} desc={`${loan.accession_no} · ${loan.borrower}${loan.class_name ? ` · ${loan.class_name}` : ""} · due ${fmtDay(loan.due_date)}`}
      actions={<><Button Icon={ArrowLeft} onClick={onCancel} disabled={busy}>Back</Button><Button variant="danger" Icon={Save} onClick={save} loading={busy} disabled={busy || (student && amount === "")}>Mark the book</Button></>}>
      <div className="care-grid">
        <div className="care-wide care-choices" role="group" aria-label="Lost or damaged">
          <button type="button" className="care-choice" aria-pressed={kind === "lost"} onClick={() => setKind("lost")}>Lost</button>
          <button type="button" className="care-choice" aria-pressed={kind === "damaged"} onClick={() => setKind("damaged")}>Damaged</button>
        </div>
        {student ? (
          <label className="dc-field" htmlFor="lib-amt"><span className="dc-field-label">Replacement charge to fees (KES, 0 = no charge)</span>
            <input id="lib-amt" type="number" min={0} step="1" className="dc-input" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        ) : <div className="care-wide dc-muted" style={{ fontSize: 13 }}>Staff borrower: the book is marked, nothing is charged.</div>}
        <label className="dc-field care-wide" htmlFor="lib-note"><span className="dc-field-label">Note (optional)</span>
          <input id="lib-note" className="dc-input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="e.g. Cover torn, pages missing" /></label>
        {student && <div className="care-wide dc-muted" style={{ fontSize: 13 }}>The charge appears on the student's fees statement as "Library". If the book turns up later, put the copy back on the shelf from the Catalogue; the fees office removes the charge.</div>}
      </div>
    </Panel>
  );
}

function Loans({ notify, onChanged }) {
  const [status, setStatus] = useState("open");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState(null);
  const [tick, setTick] = useState(0);
  const [lost, setLost] = useState(null);
  const [busy, setBusy] = useState(0);
  useEffect(() => {
    let alive = true;
    setRows(null);
    API.get("/library/loans", { params: { status }, noCache: true }).then((r) => { if (alive) setRows(r.data?.rows || []); }).catch(() => { if (alive) setRows([]); });
    return () => { alive = false; };
  }, [status, tick]);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (rows || []).filter((r) => !t || `${r.borrower} ${r.admissionNo || ""} ${r.class_name || ""} ${r.title} ${r.accession_no}`.toLowerCase().includes(t));
  }, [rows, q]);
  const giveBack = async (l) => {
    setBusy(l.id);
    try { const r = await API.post("/library/return", { loan_id: l.id }); notify(r.data?.message || "Returned."); setTick((n) => n + 1); onChanged(); }
    catch (e) { notify(errText(e, "Could not return the book."), "error"); } finally { setBusy(0); }
  };
  if (lost) return <LostForm loan={lost} notify={notify} onCancel={() => setLost(null)} onDone={() => { setLost(null); setTick((n) => n + 1); onChanged(); }} />;
  return (
    <Panel title="Books on loan" Icon={ListChecks} desc="Overdue books come first. There are no late fines.">
      <div className="lib-filters">
        <div className="care-choices" role="group" aria-label="Which loans">
          {[["open", "On loan"], ["overdue", "Overdue"], ["closed", "Returned / closed"]].map(([k, l]) => <button key={k} type="button" className="care-choice" aria-pressed={status === k} onClick={() => setStatus(k)}>{l}</button>)}
        </div>
        <div className="dc-input-wrap" style={{ flex: "0 1 300px" }}><Search size={15} />
          <input className="dc-input" placeholder="Filter by name, class, book" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter loans" /></div>
        <Button Icon={RefreshCw} onClick={() => setTick((n) => n + 1)}>Refresh</Button>
        {shown.length > 0 && <ExportButtons title={status === "overdue" ? "Overdue library books" : "Library loans"} head={["Borrower", "Adm. no.", "Class", "Book", "Copy", "Lent", "Due", "Status"]}
          rows={shown.map((r) => [r.borrower, r.admissionNo || "", r.class_name || "", r.title, r.accession_no, fmtDay(r.issued_at && todayKe(Date.parse(r.issued_at))), fmtDay(r.due_date), r.open ? (r.overdue ? `${r.days_overdue} days late` : "On loan") : r.outcome])} />}
      </div>
      {!rows ? <Skeleton h={120} />
        : shown.length === 0 ? <EmptyState Icon={BookOpen} title={status === "overdue" ? "Nothing overdue" : "No loans here"} hint="Lend books from the Lend & return tab." />
          : (
            <div className="dc-table-wrap"><table className="dc-table" aria-label="Library loans">
              <thead><tr><th>Borrower</th><th>Book</th><th>Lent</th><th>Due</th><th>Status</th><th aria-label="Actions" /></tr></thead>
              <tbody>{shown.map((r) => (
                <tr key={r.id}>
                  <td style={{ fontWeight: 600 }}>{r.borrower}<div className="dc-muted" style={{ fontSize: 12, fontWeight: 400 }}>{r.borrower_type === "staff" ? "Staff" : [r.admissionNo, r.class_name].filter(Boolean).join(" · ")}</div></td>
                  <td>{r.title}<div className="dc-muted" style={{ fontSize: 12 }}>{r.accession_no}</div></td>
                  <td>{fmtDay(r.issued_at && todayKe(Date.parse(r.issued_at)))}</td>
                  <td>{fmtDay(r.due_date)}</td>
                  <td>{r.open ? (r.overdue ? <Badge tone="danger">{r.days_overdue} day{r.days_overdue === 1 ? "" : "s"} late</Badge> : <Badge tone="info">On loan</Badge>)
                    : r.outcome === "returned" ? <Badge tone="success">Returned</Badge> : <Badge tone="warning">{r.outcome === "lost" ? "Lost" : "Damaged"}{r.charge_amount ? ` · ${kes(r.charge_amount)}` : ""}</Badge>}</td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>{r.open && <>
                    <Button size="sm" Icon={Undo2} onClick={() => giveBack(r)} loading={busy === r.id} disabled={!!busy}>Return</Button>{" "}
                    <Button size="sm" Icon={AlertTriangle} onClick={() => setLost(r)} disabled={!!busy}>Lost / damaged</Button>
                  </>}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
    </Panel>
  );
}

function TitleForm({ initial, notify, onDone, onCancel }) {
  const creating = !initial;
  const [f, setF] = useState(() => ({ title: "", author: "", isbn: "", publisher: "", subject: "", level: "", category: "textbook", shelf: "", price: "", copies: "1", condition: "new", ...(initial ? Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, v === null || v === undefined ? "" : String(v)])) : {}) }));
  const [busy, setBusy] = useState(false);
  const [camera, setCamera] = useState(false);
  const [made, setMade] = useState(null);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const save = async () => {
    setBusy(true);
    try {
      const body = { ...f, price: f.price === "" ? null : f.price };
      const r = creating ? await API.post("/library/titles", body) : await API.put(`/library/titles/${initial.id}`, body);
      notify(r.data?.message || "Saved.");
      if (creating && r.data?.copies?.length) setMade(r.data);
      else onDone(creating ? r.data?.id : initial.id);
    } catch (e) {
      notify(errText(e, "Could not save the book."), "error");
      if (e?.response?.data?.title_id) onDone(e.response.data.title_id);
    } finally { setBusy(false); }
  };
  if (made) {
    return (
      <Panel title="Book added" Icon={CheckCircle2} actions={<Button Icon={ArrowLeft} onClick={() => onDone(made.id)}>Open the book</Button>}>
        <p style={{ marginTop: 0 }}>{made.copies.length} cop{made.copies.length === 1 ? "y" : "ies"}: {made.copies[0].accession_no}{made.copies.length > 1 ? ` to ${made.copies[made.copies.length - 1].accession_no}` : ""}. Stick one sticker inside each copy.</p>
        <Button variant="primary" Icon={Printer} onClick={() => saveStickers({ ids: made.copies.map((c) => c.id).join(",") }, notify)}>Print the stickers</Button>
      </Panel>
    );
  }
  return (
    <Panel title={creating ? "Add a book" : `Edit ${initial.title}`} Icon={BookPlus}
      actions={<><Button Icon={ArrowLeft} onClick={onCancel} disabled={busy}>Back</Button><Button variant="primary" Icon={Save} onClick={save} loading={busy} disabled={busy || f.title.trim().length < 2}>Save</Button></>}>
      <div className="care-grid">
        <label className="dc-field care-wide" htmlFor="bk-title"><span className="dc-field-label">Title</span>
          <input id="bk-title" className="dc-input" value={f.title} onChange={(e) => set("title", e.target.value)} maxLength={300} placeholder="e.g. Spotlight Mathematics Grade 8" /></label>
        <label className="dc-field" htmlFor="bk-author"><span className="dc-field-label">Author (optional)</span>
          <input id="bk-author" className="dc-input" value={f.author} onChange={(e) => set("author", e.target.value)} maxLength={200} /></label>
        <div className="dc-field">
          <label className="dc-field-label" htmlFor="bk-isbn">ISBN (optional)</label>
          <div style={{ display: "flex", gap: 6 }}>
            <input id="bk-isbn" className="dc-input" value={f.isbn} onChange={(e) => set("isbn", e.target.value)} maxLength={20} placeholder="978…" inputMode="numeric" />
            <Button type="button" Icon={camera ? X : Camera} onClick={() => setCamera((c) => !c)} aria-label={camera ? "Close camera" : "Scan the ISBN barcode"} />
          </div>
        </div>
        {camera && <div className="care-wide lib-scan"><QrScanner barcodes onResult={(t) => { set("isbn", t); setCamera(false); }} hint="Point at the barcode on the back cover" /></div>}
        <label className="dc-field" htmlFor="bk-pub"><span className="dc-field-label">Publisher (optional)</span>
          <input id="bk-pub" className="dc-input" value={f.publisher} onChange={(e) => set("publisher", e.target.value)} maxLength={150} /></label>
        <label className="dc-field" htmlFor="bk-subj"><span className="dc-field-label">Subject (optional)</span>
          <input id="bk-subj" className="dc-input" value={f.subject} onChange={(e) => set("subject", e.target.value)} maxLength={100} /></label>
        <label className="dc-field" htmlFor="bk-lvl"><span className="dc-field-label">Class / level (optional)</span>
          <input id="bk-lvl" className="dc-input" value={f.level} onChange={(e) => set("level", e.target.value)} maxLength={60} placeholder="e.g. Grade 8, Form 3" /></label>
        <label className="dc-field" htmlFor="bk-cat"><span className="dc-field-label">Type</span>
          <select id="bk-cat" className="dc-select" value={f.category} onChange={(e) => set("category", e.target.value)}>{CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="dc-field" htmlFor="bk-shelf"><span className="dc-field-label">Shelf (optional)</span>
          <input id="bk-shelf" className="dc-input" value={f.shelf} onChange={(e) => set("shelf", e.target.value)} maxLength={40} placeholder="e.g. B3" /></label>
        <label className="dc-field" htmlFor="bk-price"><span className="dc-field-label">Replacement price KES (optional)</span>
          <input id="bk-price" type="number" min={0} className="dc-input" value={f.price} onChange={(e) => set("price", e.target.value)} /></label>
        {creating && <>
          <label className="dc-field" htmlFor="bk-copies"><span className="dc-field-label">Copies</span>
            <input id="bk-copies" type="number" min={0} max={200} className="dc-input" value={f.copies} onChange={(e) => set("copies", e.target.value)} /></label>
          <label className="dc-field" htmlFor="bk-cond"><span className="dc-field-label">Condition of the copies</span>
            <select id="bk-cond" className="dc-select" value={f.condition} onChange={(e) => set("condition", e.target.value)}>{CONDITIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        </>}
      </div>
    </Panel>
  );
}

function CopyRow({ c, notify, onSaved }) {
  const [status, setStatus] = useState(c.status);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { const r = await API.put(`/library/copies/${c.id}`, { status, condition: c.condition, note: c.note }); notify(r.data?.message || "Saved."); onSaved(); }
    catch (e) { notify(errText(e, "Could not save the copy."), "error"); } finally { setBusy(false); }
  };
  return (
    <tr>
      <td style={{ fontWeight: 600 }}>{c.accession_no}</td>
      <td><Badge tone={COPY_TONE[c.status]}>{c.status_label}</Badge>{c.borrower ? <div className="dc-muted" style={{ fontSize: 12 }}>{c.borrower} · due {fmtDay(c.due_date)}</div> : null}</td>
      <td>{c.condition ? CONDITIONS.find(([k]) => k === c.condition)?.[1] || c.condition : "—"}</td>
      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
        {c.status !== "out" && <>
          <select className="dc-select" aria-label={`Status of ${c.accession_no}`} value={status} onChange={(e) => setStatus(e.target.value)} style={{ width: "auto", display: "inline-block" }}>
            {c.status === "lost" && <option value="lost">Lost</option>}
            <option value="in">On the shelf</option><option value="damaged">Damaged</option><option value="withdrawn">Withdrawn</option>
          </select>{" "}
          <Button size="sm" Icon={Save} onClick={save} loading={busy} disabled={busy || status === c.status}>Save</Button>{" "}
        </>}
        <Button size="sm" Icon={Printer} onClick={() => saveStickers({ ids: String(c.id) }, notify)}>Sticker</Button>
      </td>
    </tr>
  );
}

function TitleView({ id, notify, onBack, onChanged }) {
  const [data, setData] = useState(null);
  const [tick, setTick] = useState(0);
  const [edit, setEdit] = useState(false);
  const [count, setCount] = useState("1");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    API.get(`/library/titles/${id}`, { noCache: true }).then((r) => { if (alive) setData(r.data); }).catch((e) => { if (alive) setData({ error: errText(e, "Could not load the book.") }); });
    return () => { alive = false; };
  }, [id, tick]);
  const reload = () => { setTick((n) => n + 1); onChanged(); };
  const addCopies = async () => {
    setBusy(true);
    try {
      const r = await API.post(`/library/titles/${id}/copies`, { count });
      notify(r.data?.message || "Copies added."); reload();
      if (r.data?.copies?.length) saveStickers({ ids: r.data.copies.map((c) => c.id).join(",") }, notify);
    } catch (e) { notify(errText(e, "Could not add the copies."), "error"); } finally { setBusy(false); }
  };
  if (!data) return <Panel title="Book" Icon={BookOpen}><Skeleton h={160} /></Panel>;
  if (data.error) return <Panel title="Book" Icon={BookOpen} actions={<Button Icon={ArrowLeft} onClick={onBack}>Back</Button>}><div className="dc-alert" role="alert"><AlertTriangle size={16} /><span>{data.error}</span></div></Panel>;
  const t = data.title;
  if (edit) return <TitleForm initial={t} notify={notify} onCancel={() => setEdit(false)} onDone={() => { setEdit(false); reload(); }} />;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Panel title={t.title} Icon={BookOpen} desc={[t.author, t.isbn && `ISBN ${t.isbn}`, t.category_label, t.shelf && `Shelf ${t.shelf}`, t.price !== null && `Replacement ${kes(t.price)}`].filter(Boolean).join(" · ")}
        actions={<><Button Icon={ArrowLeft} onClick={onBack}>Back</Button><Button Icon={Pencil} onClick={() => setEdit(true)}>Edit</Button><Button Icon={Printer} onClick={() => saveStickers({ title_id: t.id }, notify)} disabled={!data.copies.length}>All stickers</Button></>}>
        <div className="lib-filters">
          <label className="dc-field" htmlFor="bk-add" style={{ maxWidth: 160 }}><span className="dc-field-label">Add copies</span>
            <input id="bk-add" type="number" min={1} max={200} className="dc-input" value={count} onChange={(e) => setCount(e.target.value)} /></label>
          <Button Icon={Plus} onClick={addCopies} loading={busy} disabled={busy || !(Number(count) >= 1)} style={{ alignSelf: "flex-end" }}>Add and print stickers</Button>
          <span className="dc-muted" style={{ fontSize: 13, alignSelf: "flex-end" }}>{t.on_shelf} on the shelf · {t.on_loan} on loan · {t.lost} lost · {t.damaged} damaged</span>
        </div>
        {data.copies.length === 0 ? <EmptyState Icon={BookMarked} title="No copies yet" hint="Add copies to lend this book." /> : (
          <div className="dc-table-wrap"><table className="dc-table" aria-label="Copies">
            <thead><tr><th>Copy</th><th>Status</th><th>Condition</th><th aria-label="Actions" /></tr></thead>
            <tbody>{data.copies.map((c) => <CopyRow key={`${c.id}-${c.status}`} c={c} notify={notify} onSaved={reload} />)}</tbody>
          </table></div>
        )}
      </Panel>
      {data.loans.length > 0 && (
        <Panel title="Who borrowed it" Icon={ListChecks}>
          <div className="dc-table-wrap"><table className="dc-table" aria-label="Loan history">
            <thead><tr><th>Borrower</th><th>Copy</th><th>Lent</th><th>Due</th><th>Back</th></tr></thead>
            <tbody>{data.loans.map((l) => (
              <tr key={l.id}><td>{l.borrower}</td><td>{l.accession_no}</td><td>{fmtDay(l.issued_at && todayKe(Date.parse(l.issued_at)))}</td><td>{fmtDay(l.due_date)}</td>
                <td>{l.open ? (l.overdue ? <Badge tone="danger">Overdue</Badge> : "On loan") : l.outcome === "returned" ? fmtDay(todayKe(Date.parse(l.returned_at))) : <Badge tone="warning">{l.outcome}</Badge>}</td></tr>
            ))}</tbody>
          </table></div>
        </Panel>
      )}
    </div>
  );
}

function StickerRange({ notify }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [skip, setSkip] = useState("0");
  return (
    <Panel title="Print a sticker sheet" Icon={Printer} desc="A4 sheet of 24 labels (3 x 8, 70 x 37 mm). Skip the labels already used on a half-used sheet.">
      <div className="lib-filters">
        <label className="dc-field" htmlFor="st-from" style={{ maxWidth: 170 }}><span className="dc-field-label">From copy</span><input id="st-from" className="dc-input" value={from} onChange={(e) => setFrom(e.target.value)} placeholder="LIB-00001" /></label>
        <label className="dc-field" htmlFor="st-to" style={{ maxWidth: 170 }}><span className="dc-field-label">To copy (optional)</span><input id="st-to" className="dc-input" value={to} onChange={(e) => setTo(e.target.value)} placeholder="LIB-00048" /></label>
        <label className="dc-field" htmlFor="st-skip" style={{ maxWidth: 140 }}><span className="dc-field-label">Labels to skip</span><input id="st-skip" type="number" min={0} max={23} className="dc-input" value={skip} onChange={(e) => setSkip(e.target.value)} /></label>
        <Button Icon={Printer} style={{ alignSelf: "flex-end" }} disabled={!from.trim()} onClick={() => saveStickers({ from, to: to || undefined, skip }, notify)}>Download stickers</Button>
      </div>
    </Panel>
  );
}

function Catalogue({ notify, onChanged }) {
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [tick, setTick] = useState(0);
  const [view, setView] = useState(null); // "new" | title id
  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      API.get("/library/titles", { params: { search: q.trim() || undefined, category: cat || undefined }, noCache: true })
        .then((r) => { if (alive) setRows(r.data?.rows || []); }).catch(() => { if (alive) setRows([]); });
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [q, cat, tick]);
  const changed = () => { setTick((n) => n + 1); onChanged(); };
  if (view === "new") return <TitleForm notify={notify} onCancel={() => setView(null)} onDone={(id) => { changed(); setView(id || null); }} />;
  if (view) return <TitleView id={view} notify={notify} onBack={() => { setView(null); setTick((n) => n + 1); }} onChanged={onChanged} />;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Panel title="Catalogue" Icon={BookOpen} actions={<Button variant="primary" Icon={BookPlus} onClick={() => setView("new")}>Add a book</Button>}>
        <div className="lib-filters">
          <div className="dc-input-wrap" style={{ flex: "0 1 340px" }}><Search size={15} />
            <input className="dc-input" placeholder="Title, author, subject or ISBN" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the catalogue" /></div>
          <select className="dc-select" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Type of book" style={{ width: "auto" }}>
            <option value="">All types</option>{CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          {rows?.length > 0 && <ExportButtons title="Library catalogue" head={["Title", "Author", "ISBN", "Type", "Shelf", "Copies", "On the shelf", "On loan", "Lost", "Damaged", "Price"]}
            rows={rows.map((r) => [r.title, r.author || "", r.isbn || "", r.category_label, r.shelf || "", r.copies, r.on_shelf, r.on_loan, r.lost, r.damaged, r.price ?? ""])} />}
        </div>
        {!rows ? <Skeleton h={140} />
          : rows.length === 0 ? <EmptyState Icon={BookOpen} title={q || cat ? "No book matches" : "No books yet"} hint="Press Add a book. Each copy gets a number and a QR sticker." />
            : (
              <div className="dc-table-wrap"><table className="dc-table" aria-label="Catalogue">
                <thead><tr><th>Book</th><th>Type</th><th>Shelf</th><th>Copies</th><th>On the shelf</th><th>On loan</th><th>Lost / damaged</th><th aria-label="Actions" /></tr></thead>
                <tbody>{rows.map((r) => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 600 }}>{r.title}<div className="dc-muted" style={{ fontSize: 12, fontWeight: 400 }}>{[r.author, r.isbn && `ISBN ${r.isbn}`].filter(Boolean).join(" · ")}</div></td>
                    <td>{r.category_label}</td><td>{r.shelf || "—"}</td><td>{r.copies}</td><td>{r.on_shelf}</td><td>{r.on_loan}</td><td>{r.lost + r.damaged || "—"}</td>
                    <td style={{ textAlign: "right" }}><Button size="sm" Icon={Pencil} onClick={() => setView(r.id)}>Open</Button></td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
      </Panel>
      <StickerRange notify={notify} />
    </div>
  );
}

function Clearance({ notify }) {
  const [data, setData] = useState(null);
  const [cer, setCer] = useState("");
  const [tick, setTick] = useState(0);
  const [picked, setPicked] = useState(() => new Set());
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    API.get("/library/clearance", { noCache: true }).then((r) => { if (alive) setData(r.data || { ceremonies: [], rows: [] }); }).catch(() => { if (alive) setData({ ceremonies: [], rows: [] }); });
    return () => { alive = false; };
  }, [tick]);
  useEffect(() => { if (data?.ceremonies?.length && !cer) setCer(String(data.ceremonies[0].id)); }, [data, cer]);
  const rows = useMemo(() => (data?.rows || []).filter((r) => String(r.ceremony_id) === cer), [data, cer]);
  const send = async (ids, value) => {
    setBusy(true);
    try { const r = await API.post("/library/clearance", { ceremony_id: Number(cer), student_ids: ids, value }); notify(r.data?.message || "Saved."); setPicked(new Set()); setTick((n) => n + 1); }
    catch (e) { notify(errText(e, "Could not save the clearance."), "error"); } finally { setBusy(false); }
  };
  const toggle = (id) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  if (!data) return <Panel title="Graduation clearance" Icon={CheckCircle2}><Skeleton h={120} /></Panel>;
  if (!data.ceremonies.length) return <Panel title="Graduation clearance" Icon={CheckCircle2}><EmptyState Icon={CheckCircle2} title="No graduation being prepared" hint="When the office sets up a graduation, its candidates appear here for library clearance." /></Panel>;
  const free = rows.filter((r) => !r.books_out && !r.cleared).map((r) => r.student_id);
  return (
    <Panel title="Graduation clearance" Icon={CheckCircle2} desc="A student can be cleared for the library when they have no books out. Lost books are already on their fees."
      actions={<Button variant="primary" Icon={CheckCircle2} onClick={() => send(free, true)} loading={busy} disabled={busy || !free.length}>Clear all with no books ({free.length})</Button>}>
      <div className="lib-filters">
        <select className="dc-select" value={cer} onChange={(e) => { setCer(e.target.value); setPicked(new Set()); }} aria-label="Graduation" style={{ width: "auto" }}>
          {data.ceremonies.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.year})</option>)}
        </select>
        <Button Icon={CheckCircle2} onClick={() => send([...picked], true)} disabled={busy || !picked.size}>Clear picked</Button>
        <Button Icon={Undo2} onClick={() => send([...picked], false)} disabled={busy || !picked.size}>Undo for picked</Button>
      </div>
      {rows.length === 0 ? <EmptyState Icon={CheckCircle2} title="No candidates" /> : (
        <div className="dc-table-wrap"><table className="dc-table" aria-label="Clearance">
          <thead><tr><th aria-label="Pick" /><th>Student</th><th>Class</th><th>Books out</th><th>Library</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.student_id}>
              <td><input type="checkbox" aria-label={`Pick ${r.name}`} checked={picked.has(r.student_id)} onChange={() => toggle(r.student_id)} /></td>
              <td style={{ fontWeight: 600 }}>{r.name}<div className="dc-muted" style={{ fontSize: 12, fontWeight: 400 }}>{r.admissionNo}</div></td>
              <td>{r.studentClass || "—"}</td>
              <td>{r.books_out ? <Badge tone="danger">{r.books_out}</Badge> : "0"}</td>
              <td>{r.cleared ? <Badge tone="success">Cleared</Badge> : <Badge>Not cleared</Badge>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </Panel>
  );
}

function SettingsTab({ notify, settings, onSaved }) {
  const [f, setF] = useState({ loan_days: String(settings?.loan_days ?? 14), max_books: String(settings?.max_books ?? 3) });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { const r = await API.put("/library/settings", f); notify(r.data?.message || "Saved."); onSaved(); }
    catch (e) { notify(errText(e, "Could not save the settings."), "error"); } finally { setBusy(false); }
  };
  return (
    <Panel title="Library settings" Icon={Settings} actions={<Button variant="primary" Icon={Save} onClick={save} loading={busy} disabled={busy}>Save settings</Button>}>
      <div className="care-grid">
        <label className="dc-field" htmlFor="ls-days"><span className="dc-field-label">Loan days (the usual due date)</span>
          <input id="ls-days" type="number" min={1} max={180} className="dc-input" value={f.loan_days} onChange={(e) => setF((s) => ({ ...s, loan_days: e.target.value }))} /></label>
        <label className="dc-field" htmlFor="ls-max"><span className="dc-field-label">Most books a student may hold (0 = no limit)</span>
          <input id="ls-max" type="number" min={0} max={50} className="dc-input" value={f.max_books} onChange={(e) => setF((s) => ({ ...s, max_books: e.target.value }))} /></label>
        <div className="care-wide dc-muted" style={{ fontSize: 13 }}>There are no late fines. A lost or damaged book is charged to fees once, after you confirm it.</div>
      </div>
    </Panel>
  );
}

function LibraryInner() {
  const [toast, setToast] = useState(null);
  const notify = useCallback((msg, type = "success") => setToast({ msg, type, id: Date.now() }), []);
  const [tab, setTab] = useState("desk");
  const [sum, setSum] = useState(null);
  const [tick, setTick] = useState(0);
  const first = useRef(true);
  useEffect(() => {
    let alive = true;
    API.get("/library/summary", { noCache: true, background: !first.current }).then((r) => { if (alive) setSum(r.data); }).catch(() => { if (alive) setSum({}); });
    first.current = false;
    return () => { alive = false; };
  }, [tick]);
  const changed = useCallback(() => setTick((n) => n + 1), []);
  return (
    <Screen>
      <style>{CARE_CSS + LIB_CSS}</style>
      <PageHeader title="Library" Icon={LibraryIcon} desc="Lend and return by QR sticker, ISBN barcode or number. No late fines; lost or damaged books go to fees after you confirm." />
      <Toast toast={toast} />
      <MetricStrip loading={!sum} items={[
        { label: "Books", value: sum?.titles ?? 0, Icon: BookOpen },
        { label: "Copies", value: sum?.copies ?? 0, Icon: BookMarked },
        { label: "On loan", value: sum?.on_loan ?? 0, Icon: ListChecks },
        { label: "Overdue", value: sum?.overdue ?? 0, Icon: AlertTriangle },
        { label: "Lost / damaged", value: sum?.lost_damaged ?? 0, Icon: X },
      ]} />
      <div style={{ margin: "16px 0" }}>
        <Tabs value={tab} onChange={setTab} tabs={[
          { key: "desk", label: "Lend & return", Icon: ScanLine },
          { key: "loans", label: "On loan", Icon: ListChecks, count: sum?.overdue || undefined },
          { key: "catalogue", label: "Catalogue", Icon: BookOpen },
          { key: "clearance", label: "Clearance", Icon: CheckCircle2 },
          { key: "suggested", label: "Suggested books", Icon: Lightbulb },
          { key: "free", label: "Free resources", Icon: Globe },
          { key: "settings", label: "Settings", Icon: Settings },
        ]} />
      </div>
      <div style={{ display: "grid", gap: 16 }}>
        {tab === "desk" && <Desk notify={notify} settings={sum?.settings} onChanged={changed} />}
        {tab === "loans" && <Loans notify={notify} onChanged={changed} />}
        {tab === "catalogue" && <Catalogue notify={notify} onChanged={changed} />}
        {tab === "clearance" && <Clearance notify={notify} />}
        {tab === "suggested" && <SuggestedBooks notify={notify} onChanged={changed} />}
        {tab === "free" && <FreeShelf audience="librarian" />}
        {tab === "settings" && <SettingsTab notify={notify} settings={sum?.settings} onSaved={changed} key={`${sum?.settings?.loan_days}-${sum?.settings?.max_books}`} />}
      </div>
    </Screen>
  );
}

export default function Library() {
  return <ConfirmProvider><LibraryInner /></ConfirmProvider>;
}
