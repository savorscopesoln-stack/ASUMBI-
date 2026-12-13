/* =========================================================================
   STORES & ASSETS (update 93) — /stores, page key "Stores" (the storekeeper's account and the principal).
     Stock        items, balance, value, reorder level (low items first)
     Delivery     goods in from a supplier (quantity + unit cost)
     Issue        goods out to the Kitchen (with the meal) or a department, valued at the average cost
     Stock count  type what is on the shelf; the difference is written as a correction
     Meal cost    food issued to the Kitchen ÷ students actually served that day (kitchen meal check)
     Students     uniform, textbooks and equipment given to a student — a record only, never charged to fees
     Assets       the asset register: item, location, condition, value
     History      every delivery, issue and correction
   Backend: /api/stores/* (routes/stores.js, services/stores/stores.js).
========================================================================= */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Warehouse, Package, Truck, ArrowUpFromLine, ClipboardCheck, Utensils, Shirt, Building2, History, Plus, Save, ArrowLeft,
  Search, Trash2, Pencil, AlertTriangle, RefreshCw, X,
} from "lucide-react";
import API from "../../api";
import { Screen, PageHeader, Toast, Panel, Button, Badge, Skeleton, EmptyState, MetricStrip, Tabs, ConfirmProvider, useConfirm } from "../../components/dashboard/DashboardKit";
import ExportButtons from "../../components/ExportButtons";
import CareStudentPicker from "../../components/care/CareStudentPicker";
import { todayKe, fmtDay, CARE_CSS } from "../../components/care/careOptions";

const errText = (e, fallback) => e?.response?.data?.message || fallback;
const kes = (n) => (n === null || n === undefined ? "—" : `KES ${Number(n).toLocaleString("en-KE", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`);
const qty = (n) => Number(n || 0).toLocaleString("en-KE", { maximumFractionDigits: 3 });
const COND_TONE = { good: "success", fair: "info", poor: "warning", broken: "danger", disposed: undefined };

const ST_CSS = `
.st-filters { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 12px; }
.st-lines { display: grid; gap: 8px; }
.st-line { display: grid; gap: 8px; grid-template-columns: minmax(200px, 2fr) minmax(110px, 1fr) minmax(110px, 1fr) minmax(140px, 1.2fr) auto; align-items: end; }
.st-line.no-cost { grid-template-columns: minmax(200px, 2fr) minmax(110px, 1fr) minmax(140px, 1.6fr) auto; }
@media (max-width: 760px) { .st-line, .st-line.no-cost { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } .st-line > :first-child { grid-column: 1 / -1; } }
.st-hint { font-size: 12.5px; color: var(--text-muted); padding-bottom: 10px; }
`;

function useOptions() {
  const [opt, setOpt] = useState(null);
  useEffect(() => {
    let alive = true;
    API.get("/stores/options", { noCache: true }).then((r) => { if (alive) setOpt(r.data); }).catch(() => { if (alive) setOpt({ categories: [], units: [], meals: [], departments: ["Kitchen"], student_kinds: [], asset_conditions: [] }); });
    return () => { alive = false; };
  }, []);
  return opt;
}

function useItems(tick) {
  const [items, setItems] = useState(null);
  useEffect(() => {
    let alive = true;
    API.get("/stores/items", { noCache: true }).then((r) => { if (alive) setItems(r.data?.rows || []); }).catch(() => { if (alive) setItems([]); });
    return () => { alive = false; };
  }, [tick]);
  return items;
}

/* ---------------- stock ---------------- */

function ItemForm({ initial, opt, notify, onDone, onCancel }) {
  const [f, setF] = useState(() => ({ name: initial?.name || "", category: initial?.category || "food", unit: initial?.unit || "kg", reorder_level: initial?.reorder_level ?? "", active: initial ? initial.active : true }));
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const save = async () => {
    setBusy(true);
    try {
      const r = initial ? await API.put(`/stores/items/${initial.id}`, f) : await API.post("/stores/items", f);
      notify(r.data?.message || "Saved."); onDone();
    } catch (e) { notify(errText(e, "Could not save the item."), "error"); } finally { setBusy(false); }
  };
  return (
    <Panel title={initial ? `Edit ${initial.name}` : "Add a store item"} Icon={Package}
      actions={<><Button Icon={ArrowLeft} onClick={onCancel} disabled={busy}>Back</Button><Button variant="primary" Icon={Save} onClick={save} loading={busy} disabled={busy || f.name.trim().length < 2 || !f.unit.trim()}>Save</Button></>}>
      <div className="care-grid">
        <label className="dc-field" htmlFor="it-name"><span className="dc-field-label">Item</span>
          <input id="it-name" className="dc-input" value={f.name} onChange={(e) => set("name", e.target.value)} maxLength={150} placeholder="e.g. Maize flour" /></label>
        <label className="dc-field" htmlFor="it-cat"><span className="dc-field-label">Category</span>
          <select id="it-cat" className="dc-select" value={f.category} onChange={(e) => set("category", e.target.value)}>{(opt?.categories || []).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="dc-field" htmlFor="it-unit"><span className="dc-field-label">Unit</span>
          <input id="it-unit" className="dc-input" list="st-units" value={f.unit} onChange={(e) => set("unit", e.target.value)} maxLength={20} />
          <datalist id="st-units">{(opt?.units || []).map((u) => <option key={u} value={u} />)}</datalist></label>
        <label className="dc-field" htmlFor="it-re"><span className="dc-field-label">Reorder level (optional)</span>
          <input id="it-re" type="number" min={0} step="any" className="dc-input" value={f.reorder_level} onChange={(e) => set("reorder_level", e.target.value)} /></label>
        {initial && <label className="care-check care-wide"><input type="checkbox" checked={!f.active} onChange={(e) => set("active", !e.target.checked)} /> No longer kept (hide from the lists)</label>}
        <div className="care-wide dc-muted" style={{ fontSize: 13 }}>Only Food items issued to the Kitchen count in the meal cost. You get a notice when an item falls to its reorder level.</div>
      </div>
    </Panel>
  );
}

function Stock({ opt, notify, tick, onChanged }) {
  const items = useItems(tick);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState(null); // "new" | item
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (items || []).filter((i) => !t || `${i.name} ${i.category_label}`.toLowerCase().includes(t)).sort((a, b) => (b.low - a.low) || a.name.localeCompare(b.name));
  }, [items, q]);
  if (edit) return <ItemForm initial={edit === "new" ? null : edit} opt={opt} notify={notify} onCancel={() => setEdit(null)} onDone={() => { setEdit(null); onChanged(); }} />;
  const total = (items || []).reduce((a, i) => a + i.stock_value, 0);
  return (
    <Panel title="Stock in the store" Icon={Package} desc={items ? `${items.length} items · stock value ${kes(total)}` : undefined}
      actions={<Button variant="primary" Icon={Plus} onClick={() => setEdit("new")}>Add an item</Button>}>
      <div className="st-filters">
        <div className="dc-input-wrap" style={{ flex: "0 1 300px" }}><Search size={15} />
          <input className="dc-input" placeholder="Filter items" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter items" /></div>
        {shown.length > 0 && <ExportButtons title="Store stock" head={["Item", "Category", "Unit", "Balance", "Average cost", "Stock value", "Reorder level"]}
          rows={shown.map((i) => [i.name, i.category_label, i.unit, i.balance, i.avg_cost, i.stock_value, i.reorder_level ?? ""])} />}
      </div>
      {!items ? <Skeleton h={140} />
        : shown.length === 0 ? <EmptyState Icon={Package} title="No store items yet" hint="Add the items the store keeps, then record a delivery or a stock count." />
          : (
            <div className="dc-table-wrap"><table className="dc-table" aria-label="Stock">
              <thead><tr><th>Item</th><th>Category</th><th>Balance</th><th>Average cost</th><th>Stock value</th><th>Reorder level</th><th aria-label="Actions" /></tr></thead>
              <tbody>{shown.map((i) => (
                <tr key={i.id}>
                  <td style={{ fontWeight: 600 }}>{i.name}</td>
                  <td>{i.category_label}</td>
                  <td>{qty(i.balance)} {i.unit} {i.low && <Badge tone="warning">Low</Badge>}</td>
                  <td>{kes(i.avg_cost)}</td>
                  <td>{kes(i.stock_value)}</td>
                  <td>{i.reorder_level === null ? "—" : `${qty(i.reorder_level)} ${i.unit}`}</td>
                  <td style={{ textAlign: "right" }}><Button size="sm" Icon={Pencil} onClick={() => setEdit(i)}>Edit</Button></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
    </Panel>
  );
}

/* ---------------- delivery / issue / count ---------------- */

const blankLine = () => ({ key: Math.random().toString(36).slice(2), item_id: "", qty: "", unit_cost: "" });

function Batch({ kind, opt, notify, tick, onChanged }) {
  const items = useItems(tick);
  const [head, setHead] = useState({ date: todayKe(), supplier: "", ref_no: "", issued_to: "Kitchen", meal: "", note: "" });
  const [lines, setLines] = useState(() => [blankLine()]);
  const [busy, setBusy] = useState(false);
  const byId = useMemo(() => new Map((items || []).map((i) => [String(i.id), i])), [items]);
  const setH = (k, v) => setHead((s) => ({ ...s, [k]: v }));
  const setL = (key, k, v) => setLines((ls) => ls.map((l) => {
    if (l.key !== key) return l;
    const next = { ...l, [k]: v };
    if (k === "item_id" && kind === "delivery" && !l.unit_cost) { const it = byId.get(String(v)); if (it?.last_cost) next.unit_cost = String(it.last_cost); }
    return next;
  }));
  const ready = lines.filter((l) => l.item_id && l.qty !== "");
  const total = ready.reduce((a, l) => {
    const it = byId.get(String(l.item_id));
    if (kind === "delivery") return a + Number(l.qty || 0) * Number(l.unit_cost || 0);
    if (kind === "issue") return a + Number(l.qty || 0) * (it?.avg_cost || 0);
    return a;
  }, 0);
  const save = async () => {
    setBusy(true);
    try {
      const body = { ...head, lines: ready.map((l) => (kind === "count" ? { item_id: Number(l.item_id), counted: l.qty } : { item_id: Number(l.item_id), qty: l.qty, unit_cost: l.unit_cost === "" ? undefined : l.unit_cost })) };
      const r = await API.post(`/stores/${kind === "delivery" ? "deliveries" : kind === "issue" ? "issues" : "counts"}`, body);
      notify(r.data?.message || "Saved.");
      setLines([blankLine()]); setHead((s) => ({ ...s, supplier: kind === "delivery" ? "" : s.supplier, ref_no: "", note: "" }));
      onChanged();
    } catch (e) { notify(errText(e, "Could not save."), "error"); } finally { setBusy(false); }
  };
  const title = { delivery: "Record a delivery", issue: "Issue from the store", count: "Stock count" }[kind];
  const Icon = { delivery: Truck, issue: ArrowUpFromLine, count: ClipboardCheck }[kind];
  const okHead = kind === "delivery" ? head.supplier.trim() : kind === "issue" ? head.issued_to.trim() : true;
  if (!items) return <Panel title={title} Icon={Icon}><Skeleton h={120} /></Panel>;
  if (!items.length) return <Panel title={title} Icon={Icon}><EmptyState Icon={Package} title="No store items yet" hint="Add items in the Stock tab first." /></Panel>;
  return (
    <Panel title={title} Icon={Icon}
      desc={kind === "count" ? "Type what is on the shelf. The difference from the balance is saved as a correction." : kind === "issue" ? "Food issued to the Kitchen counts in the meal cost for that day." : undefined}
      actions={<Button variant="primary" Icon={Save} onClick={save} loading={busy} disabled={busy || !ready.length || !okHead}>{kind === "count" ? "Save the count" : "Save"}</Button>}>
      <div className="care-grid" style={{ marginBottom: 14 }}>
        <label className="dc-field" htmlFor={`b-${kind}-date`}><span className="dc-field-label">Date</span>
          <input id={`b-${kind}-date`} type="date" max={todayKe()} className="dc-input" value={head.date} onChange={(e) => setH("date", e.target.value)} /></label>
        {kind === "delivery" && <>
          <label className="dc-field" htmlFor="b-sup"><span className="dc-field-label">Supplier</span>
            <input id="b-sup" className="dc-input" value={head.supplier} onChange={(e) => setH("supplier", e.target.value)} maxLength={150} /></label>
          <label className="dc-field" htmlFor="b-ref"><span className="dc-field-label">Invoice / delivery note no. (optional)</span>
            <input id="b-ref" className="dc-input" value={head.ref_no} onChange={(e) => setH("ref_no", e.target.value)} maxLength={60} /></label>
        </>}
        {kind === "issue" && <>
          <label className="dc-field" htmlFor="b-to"><span className="dc-field-label">Issued to</span>
            <input id="b-to" className="dc-input" list="st-depts" value={head.issued_to} onChange={(e) => setH("issued_to", e.target.value)} maxLength={100} />
            <datalist id="st-depts">{(opt?.departments || ["Kitchen"]).map((d) => <option key={d} value={d} />)}</datalist></label>
          {head.issued_to.trim().toLowerCase() === "kitchen" && (
            <label className="dc-field" htmlFor="b-meal"><span className="dc-field-label">Meal (optional)</span>
              <select id="b-meal" className="dc-select" value={head.meal} onChange={(e) => setH("meal", e.target.value)}><option value="">The whole day</option>{(opt?.meals || []).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          )}
        </>}
        <label className="dc-field" htmlFor={`b-${kind}-note`}><span className="dc-field-label">Note (optional)</span>
          <input id={`b-${kind}-note`} className="dc-input" value={head.note} onChange={(e) => setH("note", e.target.value)} maxLength={300} /></label>
      </div>
      <div className="st-lines">
        {lines.map((l, n) => {
          const it = byId.get(String(l.item_id));
          return (
            <div key={l.key} className={`st-line${kind === "delivery" ? "" : " no-cost"}`}>
              <label className="dc-field" htmlFor={`l-${l.key}`}><span className="dc-field-label">Item {n + 1}</span>
                <select id={`l-${l.key}`} className="dc-select" value={l.item_id} onChange={(e) => setL(l.key, "item_id", e.target.value)}>
                  <option value="">Pick an item</option>{items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}
                </select></label>
              <label className="dc-field" htmlFor={`q-${l.key}`}><span className="dc-field-label">{kind === "count" ? "Counted" : "Quantity"}{it ? ` (${it.unit})` : ""}</span>
                <input id={`q-${l.key}`} type="number" min={0} step="any" className="dc-input" value={l.qty} onChange={(e) => setL(l.key, "qty", e.target.value)} /></label>
              {kind === "delivery" && (
                <label className="dc-field" htmlFor={`c-${l.key}`}><span className="dc-field-label">Unit cost KES</span>
                  <input id={`c-${l.key}`} type="number" min={0} step="any" className="dc-input" value={l.unit_cost} onChange={(e) => setL(l.key, "unit_cost", e.target.value)} /></label>
              )}
              <div className="st-hint">{it ? (kind === "count" && l.qty !== "" ? `Balance ${qty(it.balance)} → difference ${qty(Number(l.qty) - it.balance)}` : `In store: ${qty(it.balance)} ${it.unit}`) : ""}</div>
              <Button Icon={X} aria-label={`Remove item ${n + 1}`} onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((x) => x.key !== l.key) : [blankLine()]))} />
            </div>
          );
        })}
      </div>
      <div className="st-filters" style={{ marginTop: 12, marginBottom: 0 }}>
        <Button Icon={Plus} onClick={() => setLines((ls) => [...ls, blankLine()])} disabled={lines.length >= (opt?.max_lines || 60)}>Another item</Button>
        {kind !== "count" && ready.length > 0 && <span className="dc-muted" style={{ fontSize: 13.5 }}>{kind === "issue" ? "About " : ""}{kes(Math.round(total * 100) / 100)}</span>}
      </div>
    </Panel>
  );
}

/* ---------------- meal cost ---------------- */

function MealCost() {
  const [range, setRange] = useState(() => ({ from: new Date(Date.now() + 3 * 3600 * 1000 - 13 * 86400000).toISOString().slice(0, 10), to: todayKe() }));
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let alive = true;
    API.get("/stores/meal-cost", { params: range, noCache: true }).then((r) => { if (alive) { setData(r.data); setErr(""); } }).catch((e) => { if (alive) { setErr(errText(e, "Could not work out the meal cost.")); setData({ rows: [], totals: {} }); } });
    return () => { alive = false; };
  }, [range]);
  return (
    <Panel title="Meal cost per student" Icon={Utensils} desc="Food issued to the Kitchen that day ÷ students actually served (scanned at the kitchen meal check).">
      <div className="st-filters">
        <label className="dc-field" htmlFor="mc-from" style={{ maxWidth: 180 }}><span className="dc-field-label">From</span><input id="mc-from" type="date" className="dc-input" value={range.from} max={range.to} onChange={(e) => setRange((s) => ({ ...s, from: e.target.value }))} /></label>
        <label className="dc-field" htmlFor="mc-to" style={{ maxWidth: 180 }}><span className="dc-field-label">To</span><input id="mc-to" type="date" className="dc-input" value={range.to} max={todayKe()} onChange={(e) => setRange((s) => ({ ...s, to: e.target.value }))} /></label>
        {data?.rows?.length > 0 && <ExportButtons title="Meal cost per student" subtitle={`${fmtDay(data.from)} to ${fmtDay(data.to)}`} head={["Day", "Food issued (KES)", "Students served", "Meals served", "Per student (KES)", "Per meal (KES)"]}
          rows={data.rows.map((r) => [fmtDay(r.day), r.food_value, r.students, r.meals, r.per_student ?? "", r.per_meal ?? ""])} />}
      </div>
      {err && <div className="dc-alert" role="alert" style={{ marginBottom: 12 }}><AlertTriangle size={16} /><span>{err}</span></div>}
      {!data ? <Skeleton h={140} /> : (
        <>
          <MetricStrip items={[
            { label: "Food issued", value: kes(data.totals?.food_value || 0), Icon: ArrowUpFromLine },
            { label: "Students served", value: data.totals?.students || 0, foot: "summed over the days", Icon: Utensils },
            { label: "Average per student per day", value: data.totals?.per_student === null || data.totals?.per_student === undefined ? "—" : kes(data.totals.per_student), foot: `${data.totals?.days_counted || 0} days with food and meals`, Icon: Package },
          ]} />
          {data.kitchen_log === false && <p className="dc-muted" style={{ fontSize: 13 }}>The kitchen meal check is not set up, so no students served are counted.</p>}
          {data.rows.length === 0 ? <EmptyState Icon={Utensils} title="Nothing in these days" hint="Issue food to the Kitchen and scan the meal codes at the kitchen." /> : (
            <div className="dc-table-wrap" style={{ marginTop: 14 }}><table className="dc-table" aria-label="Meal cost">
              <thead><tr><th>Day</th><th>Food issued</th><th>Students served</th><th>Meals served</th><th>Per student</th><th>Per meal</th></tr></thead>
              <tbody>{data.rows.map((r) => (
                <tr key={r.day}><td style={{ fontWeight: 600 }}>{fmtDay(r.day)}</td><td>{kes(r.food_value)}</td><td>{r.students}</td><td>{r.meals}</td>
                  <td>{r.per_student === null ? <span className="dc-muted">{r.food_value ? "No meals scanned" : "—"}</span> : kes(r.per_student)}</td><td>{r.per_meal === null ? "—" : kes(r.per_meal)}</td></tr>
              ))}</tbody>
            </table></div>
          )}
        </>
      )}
    </Panel>
  );
}

/* ---------------- students (record only) ---------------- */

function StudentIssues({ opt, notify, tick, onChanged }) {
  const items = useItems(tick);
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [student, setStudent] = useState(null);
  const [f, setF] = useState({ kind: "uniform", item_id: "", item_name: "", qty: "1", date: todayKe(), note: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    API.get("/stores/student-issues", { noCache: true }).then((r) => { if (alive) setRows(r.data?.rows || []); }).catch(() => { if (alive) setRows([]); });
    return () => { alive = false; };
  }, [tick]);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const save = async () => {
    setBusy(true);
    try {
      const r = await API.post("/stores/student-issues", { ...f, student_id: student?.id, item_id: f.item_id || undefined });
      notify(r.data?.message || "Saved."); setAdding(false); setStudent(null); setF((s) => ({ ...s, item_id: "", item_name: "", qty: "1", note: "" })); onChanged();
    } catch (e) { notify(errText(e, "Could not save."), "error"); } finally { setBusy(false); }
  };
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (rows || []).filter((r) => !t || `${r.student_name} ${r.admissionNo || ""} ${r.class_name || ""} ${r.item_name}`.toLowerCase().includes(t));
  }, [rows, q]);
  if (adding) {
    return (
      <Panel title="Give an item to a student" Icon={Shirt} desc="A record only. Nothing is charged to fees."
        actions={<><Button Icon={ArrowLeft} onClick={() => setAdding(false)} disabled={busy}>Back</Button><Button variant="primary" Icon={Save} onClick={save} loading={busy} disabled={busy || !student || (!f.item_id && f.item_name.trim().length < 2)}>Save</Button></>}>
        <div className="care-grid">
          <div className="care-wide"><CareStudentPicker id="si-student" endpoint="/stores/students" value={student} onChange={setStudent} /></div>
          <label className="dc-field" htmlFor="si-kind"><span className="dc-field-label">What</span>
            <select id="si-kind" className="dc-select" value={f.kind} onChange={(e) => set("kind", e.target.value)}>{(opt?.student_kinds || []).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="dc-field" htmlFor="si-item"><span className="dc-field-label">From the store (optional)</span>
            <select id="si-item" className="dc-select" value={f.item_id} onChange={(e) => set("item_id", e.target.value)}>
              <option value="">Not from a store item</option>{(items || []).map((i) => <option key={i.id} value={i.id}>{i.name} ({qty(i.balance)} {i.unit})</option>)}
            </select></label>
          {!f.item_id && <label className="dc-field" htmlFor="si-name"><span className="dc-field-label">Item given</span>
            <input id="si-name" className="dc-input" value={f.item_name} onChange={(e) => set("item_name", e.target.value)} maxLength={150} placeholder="e.g. Sweater size 32" /></label>}
          <label className="dc-field" htmlFor="si-qty"><span className="dc-field-label">Quantity</span>
            <input id="si-qty" type="number" min={0} step="any" className="dc-input" value={f.qty} onChange={(e) => set("qty", e.target.value)} /></label>
          <label className="dc-field" htmlFor="si-date"><span className="dc-field-label">Date</span>
            <input id="si-date" type="date" max={todayKe()} className="dc-input" value={f.date} onChange={(e) => set("date", e.target.value)} /></label>
          <label className="dc-field care-wide" htmlFor="si-note"><span className="dc-field-label">Note (optional)</span>
            <input id="si-note" className="dc-input" value={f.note} onChange={(e) => set("note", e.target.value)} maxLength={300} /></label>
        </div>
      </Panel>
    );
  }
  return (
    <Panel title="Given to students" Icon={Shirt} desc="Uniform, textbooks and equipment given to students. A record only; nothing is charged to fees."
      actions={<Button variant="primary" Icon={Plus} onClick={() => setAdding(true)}>Give an item</Button>}>
      <div className="st-filters">
        <div className="dc-input-wrap" style={{ flex: "0 1 300px" }}><Search size={15} />
          <input className="dc-input" placeholder="Filter by student or item" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter student issues" /></div>
        {shown.length > 0 && <ExportButtons title="Items given to students" head={["Date", "Student", "Adm. no.", "Class", "What", "Item", "Quantity", "By"]}
          rows={shown.map((r) => [fmtDay(r.issue_date), r.student_name, r.admissionNo || "", r.class_name || "", r.kind_label, r.item_name, r.qty, r.by || ""])} />}
      </div>
      {!rows ? <Skeleton h={120} /> : shown.length === 0 ? <EmptyState Icon={Shirt} title="Nothing recorded yet" /> : (
        <div className="dc-table-wrap"><table className="dc-table" aria-label="Items given to students">
          <thead><tr><th>Date</th><th>Student</th><th>What</th><th>Item</th><th>Quantity</th><th>By</th></tr></thead>
          <tbody>{shown.map((r) => (
            <tr key={r.id}><td>{fmtDay(r.issue_date)}</td>
              <td style={{ fontWeight: 600 }}>{r.student_name}<div className="dc-muted" style={{ fontSize: 12, fontWeight: 400 }}>{[r.admissionNo, r.class_name].filter(Boolean).join(" · ")}</div></td>
              <td>{r.kind_label}</td><td>{r.item_name}</td><td>{qty(r.qty)}</td><td>{r.by || "—"}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </Panel>
  );
}

/* ---------------- assets ---------------- */

function AssetForm({ initial, opt, locations, notify, onDone, onCancel }) {
  const [f, setF] = useState(() => ({ name: "", category: "", location: "", condition: "good", quantity: "1", value: "", serial_no: "", acquired_on: "", note: "", ...(initial ? Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, v === null || v === undefined ? "" : String(v)])) : {}) }));
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const save = async () => {
    setBusy(true);
    try {
      const r = initial ? await API.put(`/stores/assets/${initial.id}`, f) : await API.post("/stores/assets", f);
      notify(r.data?.message || "Saved."); onDone();
    } catch (e) { notify(errText(e, "Could not save the asset."), "error"); } finally { setBusy(false); }
  };
  return (
    <Panel title={initial ? `Edit ${initial.name}` : "Add an asset"} Icon={Building2}
      actions={<><Button Icon={ArrowLeft} onClick={onCancel} disabled={busy}>Back</Button><Button variant="primary" Icon={Save} onClick={save} loading={busy} disabled={busy || f.name.trim().length < 2}>Save</Button></>}>
      <div className="care-grid">
        <label className="dc-field" htmlFor="as-name"><span className="dc-field-label">Item</span>
          <input id="as-name" className="dc-input" value={f.name} onChange={(e) => set("name", e.target.value)} maxLength={150} placeholder="e.g. Projector Epson X41" /></label>
        <label className="dc-field" htmlFor="as-loc"><span className="dc-field-label">Location</span>
          <input id="as-loc" className="dc-input" list="as-locs" value={f.location} onChange={(e) => set("location", e.target.value)} maxLength={100} placeholder="e.g. Science lab 1" />
          <datalist id="as-locs">{locations.map((l) => <option key={l} value={l} />)}</datalist></label>
        <label className="dc-field" htmlFor="as-cond"><span className="dc-field-label">Condition</span>
          <select id="as-cond" className="dc-select" value={f.condition} onChange={(e) => set("condition", e.target.value)}>{(opt?.asset_conditions || []).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="dc-field" htmlFor="as-val"><span className="dc-field-label">Value KES (optional)</span>
          <input id="as-val" type="number" min={0} className="dc-input" value={f.value} onChange={(e) => set("value", e.target.value)} /></label>
        <label className="dc-field" htmlFor="as-qty"><span className="dc-field-label">Quantity</span>
          <input id="as-qty" type="number" min={1} className="dc-input" value={f.quantity} onChange={(e) => set("quantity", e.target.value)} /></label>
        <label className="dc-field" htmlFor="as-cat"><span className="dc-field-label">Category (optional)</span>
          <input id="as-cat" className="dc-input" value={f.category} onChange={(e) => set("category", e.target.value)} maxLength={40} placeholder="e.g. Furniture, ICT, Lab" /></label>
        <label className="dc-field" htmlFor="as-sn"><span className="dc-field-label">Serial number (optional)</span>
          <input id="as-sn" className="dc-input" value={f.serial_no} onChange={(e) => set("serial_no", e.target.value)} maxLength={80} /></label>
        <label className="dc-field" htmlFor="as-acq"><span className="dc-field-label">Date acquired (optional)</span>
          <input id="as-acq" type="date" className="dc-input" value={f.acquired_on} onChange={(e) => set("acquired_on", e.target.value)} /></label>
        <label className="dc-field care-wide" htmlFor="as-note"><span className="dc-field-label">Note (optional)</span>
          <input id="as-note" className="dc-input" value={f.note} onChange={(e) => set("note", e.target.value)} maxLength={300} /></label>
      </div>
    </Panel>
  );
}

function Assets({ opt, notify }) {
  const confirm = useConfirm();
  const [data, setData] = useState(null);
  const [q, setQ] = useState("");
  const [loc, setLoc] = useState("");
  const [tick, setTick] = useState(0);
  const [edit, setEdit] = useState(null);
  useEffect(() => {
    let alive = true;
    API.get("/stores/assets", { noCache: true }).then((r) => { if (alive) setData(r.data); }).catch(() => { if (alive) setData({ rows: [], locations: [], total_value: 0 }); });
    return () => { alive = false; };
  }, [tick]);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (data?.rows || []).filter((a) => (!loc || a.location === loc) && (!t || `${a.name} ${a.location || ""} ${a.category || ""} ${a.serial_no || ""}`.toLowerCase().includes(t)));
  }, [data, q, loc]);
  const remove = async (a) => {
    if (!(await confirm(`Remove ${a.name} from the asset register? To keep a record, set the condition to Disposed instead.`, { confirmLabel: "Remove", danger: true }))) return;
    try { const r = await API.delete(`/stores/assets/${a.id}`); notify(r.data?.message || "Removed."); setTick((n) => n + 1); }
    catch (e) { notify(errText(e, "Could not remove the asset."), "error"); }
  };
  if (edit) return <AssetForm initial={edit === "new" ? null : edit} opt={opt} locations={data?.locations || []} notify={notify} onCancel={() => setEdit(null)} onDone={() => { setEdit(null); setTick((n) => n + 1); }} />;
  return (
    <Panel title="Asset register" Icon={Building2} desc={data ? `${data.rows.length} entries · value in use ${kes(data.total_value)}` : undefined}
      actions={<Button variant="primary" Icon={Plus} onClick={() => setEdit("new")}>Add an asset</Button>}>
      <div className="st-filters">
        <div className="dc-input-wrap" style={{ flex: "0 1 300px" }}><Search size={15} />
          <input className="dc-input" placeholder="Filter assets" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter assets" /></div>
        <select className="dc-select" value={loc} onChange={(e) => setLoc(e.target.value)} aria-label="Location" style={{ width: "auto" }}>
          <option value="">All locations</option>{(data?.locations || []).map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        {shown.length > 0 && <ExportButtons title="Asset register" head={["Item", "Category", "Location", "Condition", "Quantity", "Value (KES)", "Serial no.", "Acquired"]}
          rows={shown.map((a) => [a.name, a.category || "", a.location || "", a.condition_label, a.quantity, a.value ?? "", a.serial_no || "", a.acquired_on ? fmtDay(a.acquired_on) : ""])} />}
      </div>
      {!data ? <Skeleton h={120} /> : shown.length === 0 ? <EmptyState Icon={Building2} title="No assets listed" hint="Add furniture, computers, lab equipment, vehicles and other school property." /> : (
        <div className="dc-table-wrap"><table className="dc-table" aria-label="Asset register">
          <thead><tr><th>Item</th><th>Location</th><th>Condition</th><th>Quantity</th><th>Value</th><th aria-label="Actions" /></tr></thead>
          <tbody>{shown.map((a) => (
            <tr key={a.id}>
              <td style={{ fontWeight: 600 }}>{a.name}<div className="dc-muted" style={{ fontSize: 12, fontWeight: 400 }}>{[a.category, a.serial_no].filter(Boolean).join(" · ")}</div></td>
              <td>{a.location || "—"}</td><td><Badge tone={COND_TONE[a.condition]}>{a.condition_label}</Badge></td><td>{a.quantity}</td><td>{kes(a.value)}</td>
              <td style={{ textAlign: "right", whiteSpace: "nowrap" }}><Button size="sm" Icon={Pencil} onClick={() => setEdit(a)}>Edit</Button>{" "}<Button size="sm" Icon={Trash2} onClick={() => remove(a)} aria-label={`Remove ${a.name}`} /></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </Panel>
  );
}

/* ---------------- history ---------------- */

function Moves({ tick }) {
  const [range, setRange] = useState(() => ({ from: new Date(Date.now() + 3 * 3600 * 1000 - 30 * 86400000).toISOString().slice(0, 10), to: todayKe(), kind: "" }));
  const [rows, setRows] = useState(null);
  useEffect(() => {
    let alive = true;
    API.get("/stores/moves", { params: { from: range.from, to: range.to, kind: range.kind || undefined }, noCache: true }).then((r) => { if (alive) setRows(r.data?.rows || []); }).catch(() => { if (alive) setRows([]); });
    return () => { alive = false; };
  }, [range, tick]);
  return (
    <Panel title="Stock history" Icon={History}>
      <div className="st-filters">
        <label className="dc-field" htmlFor="mv-from" style={{ maxWidth: 180 }}><span className="dc-field-label">From</span><input id="mv-from" type="date" className="dc-input" value={range.from} onChange={(e) => setRange((s) => ({ ...s, from: e.target.value }))} /></label>
        <label className="dc-field" htmlFor="mv-to" style={{ maxWidth: 180 }}><span className="dc-field-label">To</span><input id="mv-to" type="date" className="dc-input" value={range.to} max={todayKe()} onChange={(e) => setRange((s) => ({ ...s, to: e.target.value }))} /></label>
        <label className="dc-field" htmlFor="mv-kind" style={{ maxWidth: 200 }}><span className="dc-field-label">Kind</span>
          <select id="mv-kind" className="dc-select" value={range.kind} onChange={(e) => setRange((s) => ({ ...s, kind: e.target.value }))}>
            <option value="">All</option><option value="delivery">Deliveries</option><option value="issue">Issues</option><option value="count">Stock counts</option><option value="student">To students</option>
          </select></label>
        {rows?.length > 0 && <ExportButtons title="Stock history" subtitle={`${fmtDay(range.from)} to ${fmtDay(range.to)}`} head={["Date", "Item", "Kind", "Quantity", "Unit cost", "Value", "Balance after", "Supplier / to", "Ref.", "By"]}
          rows={rows.map((m) => [fmtDay(m.move_date), m.item_name, m.kind_label, m.qty, m.unit_cost ?? "", m.value, m.balance_after, m.supplier || m.issued_to || "", m.ref_no || "", m.by || ""])} />}
      </div>
      {!rows ? <Skeleton h={120} /> : rows.length === 0 ? <EmptyState Icon={History} title="Nothing in these days" /> : (
        <div className="dc-table-wrap"><table className="dc-table" aria-label="Stock history">
          <thead><tr><th>Date</th><th>Item</th><th>Kind</th><th>Quantity</th><th>Value</th><th>Balance after</th><th>Supplier / to</th><th>By</th></tr></thead>
          <tbody>{rows.map((m) => (
            <tr key={m.id}><td>{fmtDay(m.move_date)}</td><td style={{ fontWeight: 600 }}>{m.item_name}</td>
              <td>{m.kind_label}{m.meal_label ? ` · ${m.meal_label}` : ""}</td>
              <td>{m.qty > 0 ? "+" : ""}{qty(m.qty)} {m.unit}</td><td>{kes(m.value)}</td><td>{qty(m.balance_after)}</td>
              <td>{m.supplier || m.issued_to || "—"}{m.ref_no ? <div className="dc-muted" style={{ fontSize: 12 }}>{m.ref_no}</div> : null}</td><td>{m.by || "—"}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </Panel>
  );
}

function StoresInner() {
  const [toast, setToast] = useState(null);
  const notify = useCallback((msg, type = "success") => setToast({ msg, type, id: Date.now() }), []);
  const [tab, setTab] = useState("stock");
  const [tick, setTick] = useState(0);
  const [sum, setSum] = useState(null);
  const opt = useOptions();
  const first = useRef(true);
  useEffect(() => {
    let alive = true;
    API.get("/stores/summary", { noCache: true, background: !first.current }).then((r) => { if (alive) setSum(r.data); }).catch(() => { if (alive) setSum({}); });
    first.current = false;
    return () => { alive = false; };
  }, [tick]);
  const changed = useCallback(() => setTick((n) => n + 1), []);
  return (
    <Screen>
      <style>{CARE_CSS + ST_CSS}</style>
      <PageHeader title="Stores & assets" Icon={Warehouse} desc="Deliveries, issues to the kitchen and departments, stock counts, the meal cost per student, items given to students and the asset register."
        actions={<Button Icon={RefreshCw} onClick={changed}>Refresh</Button>} />
      <Toast toast={toast} />
      <MetricStrip loading={!sum} items={[
        { label: "Items", value: sum?.items ?? 0, Icon: Package },
        { label: "Stock value (KES)", value: Number(sum?.stock_value || 0).toLocaleString("en-KE", { maximumFractionDigits: 0 }), Icon: Warehouse },
        { label: "Running low", value: sum?.low ?? 0, Icon: AlertTriangle },
        { label: "Kitchen today (KES)", value: Number(sum?.kitchen_today || 0).toLocaleString("en-KE", { maximumFractionDigits: 0 }), Icon: Utensils },
        { label: "Assets value (KES)", value: Number(sum?.asset_value || 0).toLocaleString("en-KE", { maximumFractionDigits: 0 }), Icon: Building2 },
      ]} />
      <div style={{ margin: "16px 0" }}>
        <Tabs value={tab} onChange={setTab} tabs={[
          { key: "stock", label: "Stock", Icon: Package, count: sum?.low || undefined },
          { key: "delivery", label: "Delivery", Icon: Truck },
          { key: "issue", label: "Issue", Icon: ArrowUpFromLine },
          { key: "count", label: "Stock count", Icon: ClipboardCheck },
          { key: "meal", label: "Meal cost", Icon: Utensils },
          { key: "students", label: "Students", Icon: Shirt },
          { key: "assets", label: "Assets", Icon: Building2 },
          { key: "history", label: "History", Icon: History },
        ]} />
      </div>
      <div style={{ display: "grid", gap: 16 }}>
        {tab === "stock" && <Stock opt={opt} notify={notify} tick={tick} onChanged={changed} />}
        {(tab === "delivery" || tab === "issue" || tab === "count") && <Batch key={tab} kind={tab} opt={opt} notify={notify} tick={tick} onChanged={changed} />}
        {tab === "meal" && <MealCost />}
        {tab === "students" && <StudentIssues opt={opt} notify={notify} tick={tick} onChanged={changed} />}
        {tab === "assets" && <Assets opt={opt} notify={notify} />}
        {tab === "history" && <Moves tick={tick} />}
      </div>
    </Screen>
  );
}

export default function Stores() {
  return <ConfirmProvider><StoresInner /></ConfirmProvider>;
}
