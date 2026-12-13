/* =========================================================================
   ID CARDS (update 95) — /id-cards, page key "ID Cards" (module "idcards"). Student and staff identity cards.
     Make cards   pick students (by class or name), staff, or type the details in by hand; preview the front and
                  back with the real photo; print a PDF for a PVC card printer (one CR80 card per page) or A4
                  sheets to cut out (10 landscape / 9 portrait cards, backs mirrored for double-sided printing).
     Designs      180 designs (18 layouts x colours x patterns; update 98 added 6 layouts), filter by shape, layout
                  and colour; pick one for this batch or set the default for students / staff.
     Cards issued every printed card with its QR code; reprint (same code) or cancel a lost card (its QR then
                  shows it is not valid).
     Settings     card titles, expiry dates, "if found" text, signatory and signature, what the front shows;
                  update 98: security features (guilloche, microtext, hologram seal, ghost photo, logo watermark,
                  school stamp) and an optional background picture, with a live preview. The logo and the stamp come
                  from School settings (reloaded when they change there).
   The back's QR code opens the online check (/verify/doc/:school/:code). Backend: /api/id-cards/* (routes/idCards.js).
========================================================================= */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  IdCard, Users, UserRound, PenLine, Palette, ListChecks, Settings, Printer, Search, RefreshCw, ChevronLeft, ChevronRight,
  Save, Trash2, Plus, Camera, CheckCircle2, Ban, FileDown, RotateCcw, X, ShieldCheck, ImagePlus,
} from "lucide-react";
import { Link } from "react-router-dom";
import API from "../../api";
import { Screen, PageHeader, Toast, Panel, Button, Badge, Skeleton, EmptyState, MetricStrip, Tabs, ConfirmProvider, useConfirm, Switch } from "../../components/dashboard/DashboardKit";
import { TEMPLATES, LAYOUTS, PALETTES, templateById, DEFAULT_STUDENT_TEMPLATE, DEFAULT_STAFF_TEMPLATE, sizeOf } from "./templates";
import { drawCardSide, fmtExpiry } from "./renderCard";
import { buildCardsPdf, downloadBlob } from "./exportPdf";
import { cardData, apiImage, imageFromUrl, readImageFile, errText, SAMPLE_PERSON, SAMPLE_STAFF } from "./cardData";

const IDC_CSS = `
.idc-make { display: grid; gap: 16px; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); align-items: start; }
@media (max-width: 1150px) { .idc-make { grid-template-columns: minmax(0, 1fr); } }
.idc-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.idc-chip { border: 1px solid var(--border); background: var(--card); color: var(--text); border-radius: 999px; padding: 6px 12px; font: inherit; font-size: 13px; cursor: pointer; display: inline-flex; gap: 6px; align-items: center; }
.idc-chip[aria-pressed='true'] { border-color: var(--primary); background: var(--primary-tint); font-weight: 600; }
.idc-filters { display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-end; margin: 12px 0; }
.idc-filters .dc-field { flex: 1 1 180px; min-width: 0; }
.idc-list { list-style: none; margin: 0; padding: 0; max-height: 460px; overflow: auto; border: 1px solid var(--border); border-radius: var(--radius-sm, 10px); }
.idc-list li { display: flex; gap: 10px; align-items: center; padding: 8px 12px; border-bottom: 1px solid var(--border); font-size: 13.5px; }
.idc-list li:last-child { border-bottom: 0; }
.idc-list label { display: flex; gap: 10px; align-items: center; flex: 1; min-width: 0; cursor: pointer; }
.idc-list .idc-who { min-width: 0; flex: 1; }
.idc-list .idc-who b { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.idc-list .idc-who span { color: var(--text-muted); font-size: 12.5px; }
.idc-sides { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); align-items: start; justify-items: center; }
.idc-side { display: grid; gap: 6px; justify-items: center; width: 100%; }
.idc-side > span { font-size: 12px; color: var(--text-muted); text-transform: uppercase; letter-spacing: .06em; }
.idc-canvas { display: block; max-width: 100%; height: auto; border-radius: 3.7% / 5.9%; box-shadow: 0 1px 2px var(--shadow-color, #0000001f), 0 6px 18px var(--shadow-color, #00000014); background: var(--card); }
.idc-canvas.is-portrait { border-radius: 5.9% / 3.7%; }
.idc-nav { display: flex; gap: 8px; align-items: center; justify-content: space-between; flex-wrap: wrap; margin-bottom: 12px; }
.idc-gallery { display: grid; gap: 14px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr)); }
.idc-design { border: 1px solid var(--border); border-radius: var(--radius-sm, 10px); padding: 10px; display: grid; gap: 8px; background: var(--card); align-content: start; }
.idc-design.is-picked { border-color: var(--primary); box-shadow: 0 0 0 2px var(--primary-tint); }
.idc-design .idc-thumb { display: flex; align-items: center; justify-content: center; min-height: 150px; }
.idc-design b { font-size: 13px; line-height: 1.3; }
.idc-design .idc-tags { display: flex; gap: 6px; flex-wrap: wrap; }
.idc-design .idc-acts { display: flex; gap: 6px; flex-wrap: wrap; }
.idc-swatch { width: 14px; height: 14px; border-radius: 50%; display: inline-block; border: 1px solid var(--border); }
.idc-print { display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr)); }
.idc-print button { justify-content: center; }
.idc-current { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.idc-form { display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr)); }
.idc-form .idc-wide { grid-column: 1 / -1; }
.idc-sig { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.idc-sig img { max-height: 60px; max-width: 240px; background: #ffffff; border: 1px solid var(--border); border-radius: 6px; padding: 4px; }
.idc-cancel { display: flex; gap: 8px; flex-wrap: wrap; align-items: flex-end; padding: 10px 12px; background: var(--hover); border-radius: var(--radius-sm, 10px); margin-top: 8px; }
.idc-cancel .dc-field { flex: 1 1 220px; }
.idc-progress { font-size: 13px; color: var(--text-secondary); }
.idc-note { font-size: 13px; color: var(--text-secondary); margin: 0; line-height: 1.45; }
.idc-section { grid-column: 1 / -1; margin: 10px 0 0; padding-top: 12px; border-top: 1px solid var(--border); display: flex; gap: 8px; align-items: center; font-size: 14.5px; font-weight: 700; color: var(--text); }
.idc-sec { display: grid; gap: 4px 12px; grid-template-columns: auto minmax(0, 1fr); align-items: start; padding: 8px 10px; border: 1px solid var(--border); border-radius: var(--radius-sm, 10px); background: var(--card); }
.idc-sec b { font-size: 13.5px; }
.idc-sec span { grid-column: 2; font-size: 12.5px; color: var(--text-secondary); line-height: 1.4; }
.idc-bg { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.idc-bg img { width: 132px; height: 84px; object-fit: cover; border: 1px solid var(--border); border-radius: 8px; }
.idc-src { display: flex; gap: 10px 16px; flex-wrap: wrap; align-items: center; padding: 10px 12px; border-radius: var(--radius-sm, 10px); background: var(--hover); font-size: 13px; color: var(--text); }
.idc-src > span { display: inline-flex; gap: 6px; align-items: center; }
.idc-range { width: 100%; accent-color: var(--primary); }
`;

const NONE = Object.freeze({});

/* ------------------------------------------------------------------ canvas */
/* One side of a card, drawn at the screen's resolution to `width` CSS pixels. */
function CardCanvas({ tpl, data, assets, side = "front", width = 340, title }) {
  const ref = useRef(null);
  const { w, h } = sizeOf(tpl);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const u = (width / w) * dpr;
    c.width = Math.round(w * u);
    c.height = Math.round(h * u);
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    drawCardSide(ctx, side, tpl, data, assets, u);
  }, [tpl, data, assets, side, width, w, h]);
  return <canvas ref={ref} className={`idc-canvas${tpl.orientation === "P" ? " is-portrait" : ""}`} style={{ width, aspectRatio: `${w} / ${h}` }} role="img" aria-label={title || `${side} of the card`} />;
}

/* Draws only once it scrolls into view (the gallery has 120 cards). */
function LazyCard(props) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver !== "function");
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return undefined;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect(); } }, { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  const { w, h } = sizeOf(props.tpl);
  return <div ref={ref} className="idc-thumb">{seen ? <CardCanvas {...props} /> : <div style={{ width: props.width, aspectRatio: `${w} / ${h}`, background: "var(--hover)", borderRadius: 10 }} />}</div>;
}

/* Fits the preview to its column. */
function useWidth(ref, fallback = 340) {
  const [wd, setWd] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver !== "function") return undefined;
    const ro = new ResizeObserver(([e]) => setWd(Math.max(200, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return wd;
}

/* ------------------------------------------------------------------ who */
function PeoplePicker({ classes, batch, onToggle, onSetMany, notify }) {
  const [type, setType] = useState("student");
  const [cls, setCls] = useState("");
  const [q, setQ] = useState("");
  const [list, setList] = useState(null);
  const [busy, setBusy] = useState(false);
  const picked = useMemo(() => new Set(batch.map((b) => b.key)), [batch]);

  const load = useCallback(async () => {
    if (type === "student" && !cls && q.trim().length < 2) { setList([]); return; }
    setBusy(true);
    try {
      const r = await API.get("/id-cards/people", { params: { type, class: type === "student" ? cls : "", search: q.trim() }, noCache: true });
      setList(r.data?.people || []);
    } catch (e) { setList([]); notify(errText(e, "Could not load the list."), "error"); } finally { setBusy(false); }
  }, [type, cls, q, notify]);
  useEffect(() => { const t = setTimeout(load, q ? 350 : 0); return () => clearTimeout(t); }, [load, q]);

  const all = list || [];
  const allPicked = all.length > 0 && all.every((p) => picked.has(p.key));
  return (
    <div>
      <div className="idc-chips" role="group" aria-label="Who">
        <button type="button" className="idc-chip" aria-pressed={type === "student"} onClick={() => { setType("student"); setList(null); }}><Users size={14} />Students</button>
        <button type="button" className="idc-chip" aria-pressed={type === "staff"} onClick={() => { setType("staff"); setList(null); }}><UserRound size={14} />Staff</button>
      </div>
      <div className="idc-filters">
        {type === "student" && (
          <label className="dc-field" htmlFor="idc-class"><span className="dc-field-label">Class</span>
            <select id="idc-class" className="dc-input" value={cls} onChange={(e) => setCls(e.target.value)}>
              <option value="">Pick a class…</option>
              {classes.map((c) => <option key={c.name} value={c.name}>{c.name} ({c.count})</option>)}
            </select>
          </label>
        )}
        <label className="dc-field" htmlFor="idc-q"><span className="dc-field-label">{type === "student" ? "Or search by name or number" : "Search by name or number"}</span>
          <input id="idc-q" className="dc-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type to search" />
        </label>
        <Button size="sm" Icon={RefreshCw} onClick={load} loading={busy}>Refresh</Button>
      </div>
      {list === null || busy ? <Skeleton h={120} /> : !all.length ? (
        <EmptyState Icon={Search} title={type === "student" && !cls && q.trim().length < 2 ? "Pick a class or search" : "Nobody found"} hint={type === "staff" ? "Teachers and office accounts are listed." : "Students who have left are not listed."} />
      ) : (
        <>
          <div className="idc-nav">
            <span className="idc-progress">{all.length} found · {all.filter((p) => !p.hasPhoto).length} without a photo</span>
            <Button size="sm" Icon={allPicked ? X : CheckCircle2} onClick={() => onSetMany(all, !allPicked)}>{allPicked ? "Unselect all" : `Select all ${all.length}`}</Button>
          </div>
          <ul className="idc-list">
            {all.map((p) => (
              <li key={p.key}>
                <label htmlFor={`idc-p-${p.key}`}>
                  <input id={`idc-p-${p.key}`} type="checkbox" checked={picked.has(p.key)} onChange={() => onToggle(p)} />
                  <span className="idc-who"><b>{p.name}</b><span>{[p.number, p.classRole, p.extra].filter(Boolean).join(" · ") || "—"}</span></span>
                </label>
                {!p.hasPhoto && <Badge tone="warning">No photo</Badge>}
                {p.card && <Badge tone="info">Card {p.card.serial}</Badge>}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

const EMPTY_MANUAL = { type: "student", name: "", number: "", classRole: "", extra: "", gender: "", residence: "" };
function ManualForm({ onAdd, notify }) {
  const [f, setF] = useState(EMPTY_MANUAL);
  const [pic, setPic] = useState(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const add = () => {
    if (f.name.trim().length < 3) return notify("Type the full name.", "error");
    if (!f.classRole.trim()) return notify(f.type === "staff" ? "Type the role (e.g. Driver, Matron)." : "Type the class.", "error");
    const slug = `${f.type}:${(f.number || f.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`.slice(0, 100);
    onAdd({ key: `manual:${slug}`, manual: true, ...f, name: f.name.trim(), hasPhoto: !!pic, photoImage: pic ? pic.image : null });
    setF((x) => ({ ...EMPTY_MANUAL, type: x.type })); setPic(null);
  };
  const pick = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try { setPic(await readImageFile(file)); } catch (err) { notify(err.message, "error"); }
  };
  return (
    <div className="idc-form">
      <div className="idc-wide idc-chips" role="group" aria-label="Card for">
        <button type="button" className="idc-chip" aria-pressed={f.type === "student"} onClick={() => setF((x) => ({ ...x, type: "student" }))}>Student card</button>
        <button type="button" className="idc-chip" aria-pressed={f.type === "staff"} onClick={() => setF((x) => ({ ...x, type: "staff" }))}>Staff card</button>
      </div>
      <label className="dc-field idc-wide" htmlFor="idm-name"><span className="dc-field-label">Full name</span><input id="idm-name" className="dc-input" value={f.name} onChange={set("name")} /></label>
      <label className="dc-field" htmlFor="idm-num"><span className="dc-field-label">{f.type === "staff" ? "Staff number (optional)" : "Admission number (optional)"}</span><input id="idm-num" className="dc-input" value={f.number} onChange={set("number")} /></label>
      <label className="dc-field" htmlFor="idm-cr"><span className="dc-field-label">{f.type === "staff" ? "Role" : "Class"}</span><input id="idm-cr" className="dc-input" value={f.classRole} onChange={set("classRole")} placeholder={f.type === "staff" ? "e.g. Driver" : "e.g. Form 3 West"} /></label>
      <label className="dc-field" htmlFor="idm-ex"><span className="dc-field-label">{f.type === "staff" ? "Subject / department (optional)" : "Assessment / UPI no. (optional)"}</span><input id="idm-ex" className="dc-input" value={f.extra} onChange={set("extra")} /></label>
      <label className="dc-field" htmlFor="idm-g"><span className="dc-field-label">Gender (optional)</span>
        <select id="idm-g" className="dc-input" value={f.gender} onChange={set("gender")}><option value="">—</option><option>Female</option><option>Male</option></select>
      </label>
      {f.type === "student" && (
        <label className="dc-field" htmlFor="idm-r"><span className="dc-field-label">Day or boarding (optional)</span>
          <select id="idm-r" className="dc-input" value={f.residence} onChange={set("residence")}><option value="">—</option><option>Day scholar</option><option>Boarder</option></select>
        </label>
      )}
      <div className="dc-field idc-wide">
        <span className="dc-field-label">Photo (optional, used for this card only)</span>
        <div className="idc-sig">
          {pic && <img src={pic.dataUrl} alt="Chosen" />}
          <label className="dc-btn dc-btn-secondary dc-btn-sm" htmlFor="idm-photo" style={{ cursor: "pointer" }}><Camera size={14} /> {pic ? "Change photo" : "Choose photo"}</label>
          <input id="idm-photo" type="file" accept="image/*" capture="user" onChange={pick} style={{ display: "none" }} />
        </div>
      </div>
      <div className="idc-wide"><Button variant="primary" Icon={Plus} onClick={add}>Add to the cards</Button></div>
    </div>
  );
}

/* ------------------------------------------------------------------ make */
function MakeTab({ summary, batch, setBatch, designId, setDesignId, assets, notify, onIssued, goDesigns }) {
  const settings = summary.settings || NONE;
  const school = summary.school || NONE;
  const [mode, setMode] = useState("system");
  const [idx, setIdx] = useState(0);
  const [expiry, setExpiry] = useState("");
  const [photoLoaded, setPhotoLoaded] = useState({ path: "", img: null });
  const [printing, setPrinting] = useState(null);
  const [progress, setProgress] = useState("");
  const previewRef = useRef(null);
  const colW = useWidth(previewRef, 520);

  const cur = batch[Math.min(idx, Math.max(0, batch.length - 1))] || null;
  const person = cur || SAMPLE_PERSON;
  const tplId = designId || (person.type === "staff" ? settings.staffTemplate || DEFAULT_STAFF_TEMPLATE : settings.studentTemplate || DEFAULT_STUDENT_TEMPLATE);
  const tpl = templateById(tplId);
  const photoPath = cur && !cur.photoImage ? cur.photo || "" : "";
  useEffect(() => {
    let alive = true;
    if (photoPath) apiImage(photoPath).then((img) => { if (alive) setPhotoLoaded({ path: photoPath, img }); });
    return () => { alive = false; };
  }, [photoPath]);
  const photoImg = cur && cur.photoImage ? cur.photoImage : (photoPath && photoLoaded.path === photoPath ? photoLoaded.img : null);
  const shown = useMemo(() => {
    const pr = cur ? { ...cur, name: cur.override?.name || cur.name } : person;
    const d = cardData(pr, settings, school, null);
    if (expiry) d.expiresOn = expiry;
    return d;
  }, [cur, person, settings, school, expiry]);
  const previewAssets = useMemo(() => ({ ...assets, photo: photoImg }), [assets, photoImg]);
  const sideW = Math.min(tpl.orientation === "P" ? 260 : 420, colW >= 560 ? Math.floor((colW - 14) / 2) : colW);

  const toggle = (p) => setBatch((b) => (b.some((x) => x.key === p.key) ? b.filter((x) => x.key !== p.key) : [...b, p]));
  const setMany = (list, on) => setBatch((b) => {
    if (!on) { const drop = new Set(list.map((p) => p.key)); return b.filter((x) => !drop.has(x.key)); }
    const have = new Set(b.map((x) => x.key));
    return [...b, ...list.filter((p) => !have.has(p.key))];
  });
  const addManual = (m) => { setBatch((b) => [...b.filter((x) => x.key !== m.key), m]); setIdx(batch.length); notify(`${m.name} added. Add another or print.`); };
  const setOverride = (name) => setBatch((b) => b.map((x) => (x.key === cur.key ? { ...x, override: { ...(x.override || {}), name } } : x)));

  const print = async (format) => {
    if (!batch.length) return notify("Pick the people first.", "error");
    setPrinting(format); setProgress("Getting the QR codes…");
    try {
      const holders = batch.map((b) => (b.manual
        ? { manual: { type: b.type, name: b.override?.name || b.name, number: b.number, classRole: b.classRole, extra: b.extra, gender: b.gender, residence: b.residence } }
        : { key: b.key, override: b.override?.name ? { name: b.override.name } : undefined }));
      const body = { holders };
      if (designId) body.templateId = designId;
      if (expiry) body.expiresOn = expiry;
      const r = await API.post("/id-cards/issue", body);
      const cards = r.data?.cards || [];
      if (!cards.length) throw new Error(r.data?.message || "No cards could be made.");
      const items = [];
      for (let i = 0; i < cards.length; i += 1) {
        const c = cards[i];
        const src = batch.find((b) => (b.manual ? b.key === c.key : b.key === c.key)) || {};
        setProgress(`Loading photos ${i + 1} of ${cards.length}…`);
        const photo = src.photoImage || (c.photo ? await apiImage(c.photo) : null);
        items.push({ tpl: templateById(c.templateId || tplId), data: cardData({ ...src, ...c }, r.data.settings || settings, r.data.school || school, c), assets: { ...assets, photo } });
      }
      const blob = await buildCardsPdf(items, {
        format, mirrorBacks: (r.data.settings || settings).mirrorBacks !== false,
        onProgress: (n, t) => setProgress(`Drawing card ${n} of ${t}…`),
      });
      const stamp = new Date().toISOString().slice(0, 10);
      downloadBlob(blob, `id-cards-${format === "pvc" ? "card-printer" : "a4-sheets"}-${stamp}.pdf`);
      const errs = r.data?.errors || [];
      notify(`${r.data.message}${errs.length ? ` ${errs.length} skipped: ${errs.map((e) => `${e.name} (${e.message})`).join(", ")}` : ""}`, errs.length ? "error" : "success");
      onIssued();
    } catch (e) {
      notify(errText(e, "Could not make the cards."), "error");
    } finally { setPrinting(null); setProgress(""); }
  };

  const nStudents = batch.filter((b) => b.type !== "staff").length;
  return (
    <div className="idc-make">
      <Panel title="Who gets a card" Icon={Users} desc="From the system (photo and details filled in) or typed in by hand.">
        <div className="idc-chips" role="group" aria-label="Source" style={{ marginBottom: 12 }}>
          <button type="button" className="idc-chip" aria-pressed={mode === "system"} onClick={() => setMode("system")}><Search size={14} />From the system</button>
          <button type="button" className="idc-chip" aria-pressed={mode === "manual"} onClick={() => setMode("manual")}><PenLine size={14} />Type in</button>
        </div>
        {mode === "system"
          ? <PeoplePicker classes={summary.classes || []} batch={batch} onToggle={toggle} onSetMany={setMany} notify={notify} />
          : <ManualForm onAdd={addManual} notify={notify} />}
      </Panel>

      <div style={{ display: "grid", gap: 16, minWidth: 0 }}>
        <Panel title="Preview" Icon={IdCard} desc={batch.length ? `${batch.length} card${batch.length === 1 ? "" : "s"} selected (${nStudents} student, ${batch.length - nStudents} staff).` : "A sample card. Pick people on the left to see theirs."}
          actions={batch.length ? <Button size="sm" Icon={Trash2} onClick={() => { setBatch([]); setIdx(0); }}>Clear</Button> : null}>
          {batch.length > 1 && (
            <div className="idc-nav">
              <Button size="sm" Icon={ChevronLeft} onClick={() => setIdx((i) => Math.max(0, i - 1))} disabled={idx <= 0}>Previous</Button>
              <span className="idc-progress">{Math.min(idx, batch.length - 1) + 1} of {batch.length}: {cur?.name}</span>
              <Button size="sm" onClick={() => setIdx((i) => Math.min(batch.length - 1, i + 1))} disabled={idx >= batch.length - 1}>Next <ChevronRight size={14} /></Button>
            </div>
          )}
          <div ref={previewRef} className="idc-sides">
            <div className="idc-side"><span>Front</span><CardCanvas tpl={tpl} data={shown} assets={previewAssets} width={sideW} title={`Front of ${shown.name}'s card`} /></div>
            <div className="idc-side"><span>Back</span><CardCanvas tpl={tpl} data={shown} assets={previewAssets} side="back" width={sideW} title={`Back of ${shown.name}'s card`} /></div>
          </div>
          {cur && (
            <div className="idc-form" style={{ marginTop: 14 }}>
              <label className="dc-field" htmlFor="idc-ovr"><span className="dc-field-label">Name printed on this card</span>
                <input id="idc-ovr" className="dc-input" value={cur.override?.name ?? cur.name} onChange={(e) => setOverride(e.target.value)} />
              </label>
              <div className="dc-field"><span className="dc-field-label">&nbsp;</span>
                <Button size="sm" Icon={X} onClick={() => { toggle(cur); setIdx((i) => Math.max(0, i - 1)); }}>Remove from the cards</Button>
              </div>
            </div>
          )}
          {cur && !cur.hasPhoto && <p className="idc-note" style={{ marginTop: 10 }}>No photo on record: the card shows a silhouette. Add the photo on the student or teacher profile (office staff: their own My photo), or type the card in by hand with a photo.</p>}
        </Panel>

        <Panel title="Design and print" Icon={Printer}>
          <div className="idc-current" style={{ marginBottom: 12 }}>
            <CardCanvas tpl={tpl} data={shown} assets={previewAssets} width={tpl.orientation === "P" ? 70 : 110} title="Chosen design" />
            <div style={{ flex: 1, minWidth: 180 }}>
              <b style={{ display: "block" }}>{tpl.name}</b>
              <span className="idc-progress">{designId ? "Chosen for these cards" : "The default design (students and staff each use their own)"}</span>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Button size="sm" Icon={Palette} onClick={goDesigns}>Change design</Button>
              {designId && <Button size="sm" Icon={RotateCcw} onClick={() => setDesignId(null)}>Use the defaults</Button>}
            </div>
          </div>
          <div className="idc-form" style={{ marginBottom: 12 }}>
            <label className="dc-field" htmlFor="idc-exp"><span className="dc-field-label">Valid until (empty = the settings date)</span>
              <input id="idc-exp" type="date" className="dc-input" value={expiry} onChange={(e) => setExpiry(e.target.value)} />
            </label>
          </div>
          <div className="idc-print">
            <Button variant="primary" Icon={FileDown} loading={printing === "pvc"} disabled={!!printing || !batch.length} onClick={() => print("pvc")}>PDF for the card printer</Button>
            <Button Icon={FileDown} loading={printing === "a4"} disabled={!!printing || !batch.length} onClick={() => print("a4")}>A4 sheets to cut out</Button>
          </div>
          {progress && <p className="idc-progress" style={{ marginTop: 10 }} aria-live="polite">{progress}</p>}
          <p className="idc-note" style={{ marginTop: 10 }}>
            Card printer: one card per page at the real size (85.6 × 54 mm), front then back. A4: 10 landscape or 9 portrait cards per sheet; print the
            backs on the other side (flip on the long edge). Each card gets a QR code that shows it is genuine. Printing the same card again keeps its code;
            a new expiry, class or number makes a new card and the old one stops being valid.
          </p>
        </Panel>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ designs */
function DesignsTab({ summary, assets, designId, setDesignId, onSaved, notify, sample }) {
  const settings = summary.settings || NONE;
  const [orient, setOrient] = useState("all");
  const [layout, setLayout] = useState("");
  const [colour, setColour] = useState("");
  const [side, setSide] = useState("front");
  const [who, setWho] = useState(sample && sample.type === "staff" ? "staff" : "student");
  const [saving, setSaving] = useState("");
  const list = TEMPLATES.filter((t) => (orient === "all" || t.orientation === orient) && (!layout || t.layout === layout) && (!colour || t.palette.key === colour));
  const person = sample || (who === "staff" ? SAMPLE_STAFF : SAMPLE_PERSON);
  const data = useMemo(() => cardData(person, settings, summary.school || NONE, null), [person, settings, summary.school]);
  const setDefault = async (key, id) => {
    setSaving(`${key}:${id}`);
    try { await API.put("/id-cards/settings", { [key]: id }); notify(`Default design for ${key === "studentTemplate" ? "students" : "staff"} saved.`); onSaved(); } catch (e) { notify(errText(e, "Could not save."), "error"); } finally { setSaving(""); }
  };
  return (
    <Panel title={`${TEMPLATES.length} designs`} Icon={Palette} desc={`${LAYOUTS.length} layouts in many colours and patterns. Your logo (from School settings), the photo and the details are filled in for you; every card carries the security features chosen in Settings.`}>
      <div className="idc-filters">
        <div className="idc-chips" role="group" aria-label="Shape">
          {[["all", "All"], ["L", "Landscape"], ["P", "Portrait"]].map(([k, l]) => <button key={k} type="button" className="idc-chip" aria-pressed={orient === k} onClick={() => setOrient(k)}>{l}</button>)}
        </div>
        <label className="dc-field" htmlFor="idd-layout"><span className="dc-field-label">Layout</span>
          <select id="idd-layout" className="dc-input" value={layout} onChange={(e) => setLayout(e.target.value)}>
            <option value="">All layouts</option>
            {LAYOUTS.filter((l) => orient === "all" || l.orientation === orient).map((l) => <option key={l.key} value={l.key}>{l.label}</option>)}
          </select>
        </label>
        <label className="dc-field" htmlFor="idd-colour"><span className="dc-field-label">Colour</span>
          <select id="idd-colour" className="dc-input" value={colour} onChange={(e) => setColour(e.target.value)}>
            <option value="">All colours</option>
            {PALETTES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
        </label>
        <div className="idc-chips" role="group" aria-label="Side">
          <button type="button" className="idc-chip" aria-pressed={side === "front"} onClick={() => setSide("front")}>Front</button>
          <button type="button" className="idc-chip" aria-pressed={side === "back"} onClick={() => setSide("back")}>Back</button>
        </div>
        {!sample && (
          <div className="idc-chips" role="group" aria-label="Sample">
            <button type="button" className="idc-chip" aria-pressed={who === "student"} onClick={() => setWho("student")}>Student</button>
            <button type="button" className="idc-chip" aria-pressed={who === "staff"} onClick={() => setWho("staff")}>Staff</button>
          </div>
        )}
      </div>
      <p className="idc-progress" style={{ margin: "0 0 12px" }}>{list.length} shown</p>
      <div className="idc-gallery">
        {list.map((t) => {
          const isStu = (settings.studentTemplate || DEFAULT_STUDENT_TEMPLATE) === t.id;
          const isStaff = (settings.staffTemplate || DEFAULT_STAFF_TEMPLATE) === t.id;
          return (
            <div key={t.id} className={`idc-design${designId === t.id ? " is-picked" : ""}`}>
              <LazyCard tpl={t} data={data} assets={assets} side={side} width={t.orientation === "P" ? 118 : 188} title={t.name} />
              <b>{t.name}</b>
              <div className="idc-tags">
                <span className="idc-swatch" style={{ background: t.palette.primary }} aria-hidden="true" />
                <span className="idc-swatch" style={{ background: t.palette.accent }} aria-hidden="true" />
                <Badge>{t.orientation === "P" ? "Portrait" : "Landscape"}</Badge>
                {isStu && <Badge tone="success">Students</Badge>}
                {isStaff && <Badge tone="success">Staff</Badge>}
              </div>
              <div className="idc-acts">
                <Button size="sm" variant={designId === t.id ? "primary" : "secondary"} onClick={() => { setDesignId(t.id); notify(`${t.name} chosen for these cards.`); }}>Use</Button>
                {!isStu && <Button size="sm" loading={saving === `studentTemplate:${t.id}`} onClick={() => setDefault("studentTemplate", t.id)}>Students default</Button>}
                {!isStaff && <Button size="sm" loading={saving === `staffTemplate:${t.id}`} onClick={() => setDefault("staffTemplate", t.id)}>Staff default</Button>}
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------------ register */
const STATUS_TONE = { active: "success", replaced: undefined, revoked: "danger" };
const STATUS_LABEL = { active: "Valid", replaced: "Replaced", revoked: "Cancelled" };
function RegisterTab({ notify, onReprint, onChanged }) {
  const [status, setStatus] = useState("active");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState(null);
  const [cancelId, setCancelId] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const confirm = useConfirm();
  const load = useCallback(async () => {
    try { const r = await API.get("/id-cards/cards", { params: { status, search: q.trim() }, noCache: true }); setRows(r.data?.cards || []); } catch (e) { setRows([]); notify(errText(e, "Could not load the cards."), "error"); }
  }, [status, q, notify]);
  useEffect(() => { const t = setTimeout(load, q ? 350 : 0); return () => clearTimeout(t); }, [load, q]);
  const doCancel = async (c) => {
    if (reason.trim().length < 3) return notify("Say why (e.g. lost, stolen, left the school).", "error");
    const ok = await confirm(`Cancel ${c.name}'s card No. ${c.serial}? Its QR code will show it is not valid. This cannot be undone.`, { danger: true, confirmLabel: "Cancel the card" });
    if (!ok) return;
    setBusy(true);
    try { const r = await API.post(`/id-cards/cards/${c.id}/revoke`, { reason: reason.trim() }); notify(r.data?.message || "Card cancelled."); setCancelId(null); setReason(""); load(); onChanged(); } catch (e) { notify(errText(e, "Could not cancel the card."), "error"); } finally { setBusy(false); }
  };
  return (
    <Panel title="Cards issued" Icon={ListChecks} desc="Every printed card. Reprint keeps the same QR code; cancel a lost card so its QR shows it is not valid.">
      <div className="idc-filters">
        <div className="idc-chips" role="group" aria-label="Status">
          {[["active", "Valid"], ["replaced", "Replaced"], ["revoked", "Cancelled"], ["all", "All"]].map(([k, l]) => <button key={k} type="button" className="idc-chip" aria-pressed={status === k} onClick={() => setStatus(k)}>{l}</button>)}
        </div>
        <label className="dc-field" htmlFor="idr-q"><span className="dc-field-label">Search name, number, class or code</span><input id="idr-q" className="dc-input" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <Button size="sm" Icon={RefreshCw} onClick={load}>Refresh</Button>
      </div>
      {rows === null ? <Skeleton h={160} /> : !rows.length ? <EmptyState Icon={IdCard} title="No cards here yet" hint="Cards appear here when you print them." /> : (
        <div className="dc-table-wrap">
          <table className="dc-table">
            <thead><tr><th>Name</th><th>Number</th><th>Class / role</th><th>Card</th><th>Valid until</th><th>Status</th><th>Printed</th><th /></tr></thead>
            <tbody>
              {rows.map((c) => (
                <React.Fragment key={c.id}>
                  <tr>
                    <td><b>{c.name}</b><div className="idc-progress">{c.type === "staff" ? "Staff" : "Student"}{c.key.startsWith("manual:") ? " · typed in" : ""}</div></td>
                    <td>{c.number || "—"}</td>
                    <td>{c.classRole || "—"}</td>
                    <td>No. {c.serial}{c.code && <div className="idc-progress" style={{ fontFamily: "monospace" }}>{c.code}</div>}</td>
                    <td>{c.expiresOn ? fmtExpiry(c.expiresOn) : "No expiry"}</td>
                    <td><Badge tone={STATUS_TONE[c.status]}>{STATUS_LABEL[c.status] || c.status}</Badge>{c.revokeReason && <div className="idc-progress">{c.revokeReason}</div>}</td>
                    <td>{c.issuedAt ? new Date(c.issuedAt).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) : "—"}{c.issuedBy && <div className="idc-progress">{c.issuedBy}</div>}</td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {c.status === "active" && <Button size="sm" Icon={Printer} onClick={() => onReprint(c)}>Reprint</Button>}{" "}
                      {c.status === "active" && <Button size="sm" Icon={Ban} onClick={() => { setCancelId(cancelId === c.id ? null : c.id); setReason(""); }}>Cancel</Button>}
                    </td>
                  </tr>
                  {cancelId === c.id && (
                    <tr><td colSpan={8}>
                      <div className="idc-cancel">
                        <label className="dc-field" htmlFor={`idr-why-${c.id}`}><span className="dc-field-label">Why is this card cancelled?</span>
                          <input id={`idr-why-${c.id}`} className="dc-input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Lost, stolen, left the school…" />
                        </label>
                        <Button size="sm" variant="danger" Icon={Ban} loading={busy} onClick={() => doCancel(c)}>Cancel this card</Button>
                        <Button size="sm" onClick={() => setCancelId(null)}>Keep it</Button>
                      </div>
                    </td></tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

/* ------------------------------------------------------------------ settings */
function SwitchRow({ checked, onChange, label }) {
  return (
    <div style={{ display: "flex", flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "flex-start", minHeight: 40 }}>
      <Switch checked={checked} onChange={onChange} label={label} />
      <span style={{ fontSize: 13.5, color: "var(--text)" }}>{label}</span>
    </div>
  );
}
/* update 98: the security features printed on the cards (all on unless switched off). */
const SECURITY_ROWS = [
  ["secGuilloche", "Guilloche line-work", "Fine interlaced lines and a rosette under the details, like on bank notes. Very hard to copy or scan cleanly."],
  ["secMicrotext", "Microtext", "The school name and card number in tiny 0.8 mm letters round the photo and along the back. It looks like a line; a magnifier reads it."],
  ["secHologram", "Hologram seal", "A rainbow seal over the corner of the photo, so a photo stuck on top shows at once."],
  ["secGhost", "Ghost photo", "A small faded copy of the photo on the back."],
  ["secWatermark", "Logo watermark", "The school logo, very faint, behind the details."],
  ["secStamp", "School stamp", "The stamp from School settings pressed over the signature on the back."],
];
const BG_LIMIT = 880 * 1024; // the backend takes up to 900 KB

function SettingsTab({ settings, school = NONE, assets = NONE, notify, onSaved }) {
  const [f, setF] = useState(() => ({ ...settings }));
  const [saving, setSaving] = useState(false);
  const [bgImg, setBgImg] = useState(null); // a newly picked background (not saved yet)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const pickSig = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try { const r = await readImageFile(file, { maxW: 600, maxH: 200, type: "image/png" }); setF((x) => ({ ...x, signature: r.dataUrl })); } catch (err) { notify(err.message, "error"); }
  };
  const pickBg = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      let r = await readImageFile(file, { maxW: 1400, maxH: 1400, type: "image/jpeg", quality: 0.82 });
      if (r.dataUrl.length > BG_LIMIT) r = await readImageFile(file, { maxW: 1000, maxH: 1000, type: "image/jpeg", quality: 0.7 });
      if (r.dataUrl.length > BG_LIMIT) throw new Error("That picture is too detailed. Try a smaller one.");
      setBgImg(r.image);
      setF((x) => ({ ...x, backgroundImage: r.dataUrl }));
      notify("Background added. Check the preview, then save.");
    } catch (err) { notify(err.message, "error"); }
  };
  const removeBg = () => { setBgImg(null); setF((x) => ({ ...x, backgroundImage: "" })); };
  const hasBg = f.backgroundImage === undefined ? !!settings.hasBackground : !!f.backgroundImage;
  const save = async () => {
    setSaving(true);
    try {
      const keys = ["studentTemplate", "staffTemplate", "studentExpiry", "staffExpiry", "studentTitle", "staffTitle", "returnText", "signatoryName", "signatoryTitle", "signature", "showGender", "showResidence", "printFormat", "mirrorBacks",
        ...SECURITY_ROWS.map(([k]) => k), "backgroundStrength", "backgroundSides", "backgroundFor"];
      const body = Object.fromEntries(keys.map((k) => [k, f[k]]));
      if (f.backgroundImage !== undefined) body.backgroundImage = f.backgroundImage; // only when picked or removed
      await API.put("/id-cards/settings", body);
      notify("ID card settings saved.");
      onSaved();
    } catch (e) { notify(errText(e, "Could not save the settings."), "error"); } finally { setSaving(false); }
  };

  // live preview with what is on the form now (not saved yet)
  const staffPreview = f.backgroundFor === "staff";
  const pv = useMemo(() => {
    const st = { ...f, hasBackground: hasBg, backgroundImage: undefined };
    const card = { code: "IDC-SAMPLE-0001", serial: 1, expiresOn: (staffPreview ? f.staffExpiry : f.studentExpiry) || "", verifyUrl: "https://doravo.co.ke/verify/doc/sample/IDC-SAMPLE-0001" };
    return cardData(staffPreview ? SAMPLE_STAFF : SAMPLE_PERSON, st, school, card);
  }, [f, hasBg, school, staffPreview]);
  const pvTpl = templateById((staffPreview ? f.staffTemplate || DEFAULT_STAFF_TEMPLATE : f.studentTemplate || DEFAULT_STUDENT_TEMPLATE));
  const bgForPreview = f.backgroundImage === undefined ? (assets.background || null) : (f.backgroundImage ? bgImg : null);
  const pvAssets = useMemo(() => ({ ...assets, background: bgForPreview }), [assets, bgForPreview]);
  const pvW = pvTpl.orientation === "P" ? 190 : 300;

  return (
    <Panel title="Card settings" Icon={Settings} desc="What every card shows. The school name, logo, motto, contacts and stamp come from School settings.">
      <div className="idc-src" role="status">
        <span>{school.hasLogo ? <CheckCircle2 size={15} color="var(--success, #16a34a)" /> : <X size={15} />} School logo: {school.hasLogo ? "taken from School settings" : "not set yet. Cards show a crest with your initials."}</span>
        <span>{school.hasStamp ? <CheckCircle2 size={15} color="var(--success, #16a34a)" /> : <X size={15} />} School stamp: {school.hasStamp ? "taken from School settings" : "not set yet"}</span>
        <Link className="dc-btn dc-btn-secondary dc-btn-sm" to="/school-settings">Change in School settings</Link>
      </div>
      <div className="idc-form" style={{ marginTop: 12 }}>
        <label className="dc-field" htmlFor="ids-st"><span className="dc-field-label">Student card title</span><input id="ids-st" className="dc-input" value={f.studentTitle || ""} onChange={set("studentTitle")} maxLength={40} /></label>
        <label className="dc-field" htmlFor="ids-sf"><span className="dc-field-label">Staff card title</span><input id="ids-sf" className="dc-input" value={f.staffTitle || ""} onChange={set("staffTitle")} maxLength={40} /></label>
        <label className="dc-field" htmlFor="ids-se"><span className="dc-field-label">Student cards valid until (empty = no date)</span><input id="ids-se" type="date" className="dc-input" value={f.studentExpiry || ""} onChange={set("studentExpiry")} /></label>
        <label className="dc-field" htmlFor="ids-fe"><span className="dc-field-label">Staff cards valid until (empty = no date)</span><input id="ids-fe" type="date" className="dc-input" value={f.staffExpiry || ""} onChange={set("staffExpiry")} /></label>
        <label className="dc-field idc-wide" htmlFor="ids-rt"><span className="dc-field-label">Back of the card: if found, return to…</span><textarea id="ids-rt" className="dc-input" rows={2} style={{ minHeight: 64, height: "auto", resize: "vertical" }} value={f.returnText || ""} onChange={set("returnText")} maxLength={200} /></label>
        <label className="dc-field" htmlFor="ids-sn"><span className="dc-field-label">Signed by (name, optional)</span><input id="ids-sn" className="dc-input" value={f.signatoryName || ""} onChange={set("signatoryName")} maxLength={80} /></label>
        <label className="dc-field" htmlFor="ids-stt"><span className="dc-field-label">Title under the signature</span><input id="ids-stt" className="dc-input" value={f.signatoryTitle || ""} onChange={set("signatoryTitle")} maxLength={60} /></label>
        <div className="dc-field idc-wide">
          <span className="dc-field-label">Signature (a scan or photo of the signature on white paper)</span>
          <div className="idc-sig">
            {f.signature ? <img src={f.signature} alt="Signature" /> : <span className="idc-progress">None yet</span>}
            <label className="dc-btn dc-btn-secondary dc-btn-sm" htmlFor="ids-sig" style={{ cursor: "pointer" }}><Camera size={14} /> {f.signature ? "Change" : "Upload"}</label>
            <input id="ids-sig" type="file" accept="image/png,image/jpeg" onChange={pickSig} style={{ display: "none" }} />
            {f.signature && <Button size="sm" Icon={Trash2} onClick={() => setF((x) => ({ ...x, signature: "" }))}>Remove</Button>}
          </div>
        </div>
        <label className="dc-field" htmlFor="ids-dst"><span className="dc-field-label">Default design for students</span>
          <select id="ids-dst" className="dc-input" value={f.studentTemplate || DEFAULT_STUDENT_TEMPLATE} onChange={set("studentTemplate")}>{TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        </label>
        <label className="dc-field" htmlFor="ids-dsf"><span className="dc-field-label">Default design for staff</span>
          <select id="ids-dsf" className="dc-input" value={f.staffTemplate || DEFAULT_STAFF_TEMPLATE} onChange={set("staffTemplate")}>{TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        </label>
        <SwitchRow checked={f.showGender !== false} onChange={(v) => setF((x) => ({ ...x, showGender: v }))} label="Show gender on the front" />
        <SwitchRow checked={f.showResidence !== false} onChange={(v) => setF((x) => ({ ...x, showResidence: v }))} label="Show day / boarding on student cards" />
        <SwitchRow checked={f.mirrorBacks !== false} onChange={(v) => setF((x) => ({ ...x, mirrorBacks: v }))} label="A4: mirror the back sheet for double-sided printing" />

        <h3 className="idc-section"><ShieldCheck size={17} /> Security features</h3>
        <p className="idc-note idc-wide">Printed on every card to make copies and changed cards easy to spot. The QR code on the back is always there: scanning it shows whether the card is valid.</p>
        {SECURITY_ROWS.map(([k, label, hint]) => (
          <div key={k} className="idc-sec">
            <Switch checked={f[k] !== false} onChange={(v) => setF((x) => ({ ...x, [k]: v }))} label={label} />
            <b>{label}</b>
            <span>{hint}</span>
          </div>
        ))}

        <h3 className="idc-section"><ImagePlus size={17} /> Background picture (optional)</h3>
        <div className="dc-field idc-wide">
          <span className="dc-field-label">A photo of the school, a pattern or a texture. It goes under every design, softened so the details stay easy to read.</span>
          <div className="idc-bg">
            {hasBg ? (f.backgroundImage ? <img src={f.backgroundImage} alt="Background picture" /> : <span className="idc-progress">A background is saved.</span>) : <span className="idc-progress">None. The cards use their own colours.</span>}
            <label className="dc-btn dc-btn-secondary dc-btn-sm" htmlFor="ids-bg" style={{ cursor: "pointer" }}><Camera size={14} /> {hasBg ? "Change picture" : "Add a picture"}</label>
            <input id="ids-bg" type="file" accept="image/png,image/jpeg" onChange={pickBg} style={{ display: "none" }} />
            {hasBg && <Button size="sm" Icon={Trash2} onClick={removeBg}>Remove</Button>}
          </div>
        </div>
        {hasBg && (
          <>
            <label className="dc-field" htmlFor="ids-bgs"><span className="dc-field-label">How strongly it shows: {Number(f.backgroundStrength) || 30}%</span>
              <input id="ids-bgs" type="range" min={10} max={60} step={5} className="idc-range" value={Number(f.backgroundStrength) || 30} onChange={(e) => setF((x) => ({ ...x, backgroundStrength: Number(e.target.value) }))} />
              <span className="dc-field-hint">{(Number(f.backgroundStrength) || 30) > 45 ? "Strong: check the details are still easy to read." : "Soft: the details stay clear."}</span>
            </label>
            <label className="dc-field" htmlFor="ids-bgside"><span className="dc-field-label">Which sides</span>
              <select id="ids-bgside" className="dc-input" value={f.backgroundSides || "front"} onChange={set("backgroundSides")}>
                <option value="front">Front only</option>
                <option value="both">Front and back</option>
              </select>
            </label>
            <label className="dc-field" htmlFor="ids-bgfor"><span className="dc-field-label">Whose cards</span>
              <select id="ids-bgfor" className="dc-input" value={f.backgroundFor || "all"} onChange={set("backgroundFor")}>
                <option value="all">Students and staff</option>
                <option value="student">Students only</option>
                <option value="staff">Staff only</option>
              </select>
            </label>
          </>
        )}
        <div className="dc-field idc-wide">
          <span className="dc-field-label">Preview ({staffPreview ? "staff" : "student"} default design, not saved yet)</span>
          <div className="idc-sides">
            <div className="idc-side"><span>Front</span><CardCanvas tpl={pvTpl} data={pv} assets={pvAssets} width={pvW} title="Preview of the front" /></div>
            <div className="idc-side"><span>Back</span><CardCanvas tpl={pvTpl} data={pv} assets={pvAssets} side="back" width={pvW} title="Preview of the back" /></div>
          </div>
        </div>
      </div>
      <div style={{ marginTop: 14 }}><Button variant="primary" Icon={Save} loading={saving} onClick={save}>Save settings</Button></div>
    </Panel>
  );
}

/* ------------------------------------------------------------------ page */
function IdCardsInner() {
  const [toast, setToast] = useState(null);
  const notify = useCallback((msg, type = "success") => setToast({ msg, type, id: Date.now() }), []);
  const [tab, setTab] = useState("make");
  const [sum, setSum] = useState(null);
  const [tick, setTick] = useState(0);
  const [batch, setBatch] = useState([]);
  const [designId, setDesignId] = useState(null);
  const [pics, setPics] = useState({}); // update 98: logo / stamp / background, keyed by address + version
  const [sig, setSig] = useState(null);
  const first = useRef(true);

  useEffect(() => {
    let alive = true;
    API.get("/id-cards/summary", { noCache: true, background: !first.current }).then((r) => { if (alive) setSum(r.data || {}); }).catch((e) => { if (alive) { setSum({ failed: true }); notify(errText(e, "Could not load ID cards."), "error"); } });
    first.current = false;
    return () => { alive = false; };
  }, [tick, notify]);
  // update 98: the logo and stamp are the ones in School settings; ?v= changes with them, so a new one shows at once
  const logoKey = sum?.school?.hasLogo ? `/id-cards/logo?v=${encodeURIComponent(sum.school.logoUrl || "1")}` : "";
  const stampKey = sum?.school?.hasStamp ? `/id-cards/stamp?v=${encodeURIComponent(sum.school.stampUrl || "1")}` : "";
  const bgKey = sum?.settings?.hasBackground ? `/id-cards/background?v=${encodeURIComponent(sum.settings.backgroundVersion || "1")}` : "";
  useEffect(() => {
    let alive = true;
    for (const k of [logoKey, stampKey, bgKey]) {
      if (k) apiImage(k).then((img) => { if (alive) setPics((m) => (m[k] === img ? m : { ...m, [k]: img })); });
    }
    return () => { alive = false; };
  }, [logoKey, stampKey, bgKey]);
  const logo = (logoKey && pics[logoKey]) || null;
  const stamp = (stampKey && pics[stampKey]) || null;
  const background = (bgKey && pics[bgKey]) || null;
  useEffect(() => { let alive = true; imageFromUrl(sum?.settings?.signature || "").then((i) => { if (alive) setSig(i); }); return () => { alive = false; }; }, [sum?.settings?.signature]);
  const assets = useMemo(() => ({ logo, signature: sig, stamp, background }), [logo, sig, stamp, background]);
  const changed = useCallback(() => setTick((n) => n + 1), []);

  const reprint = (c) => {
    const p = c.key.startsWith("manual:")
      ? { key: c.key, manual: true, type: c.type, name: c.name, number: c.number, classRole: c.classRole, extra: c.extra, gender: c.gender, residence: c.residence, hasPhoto: false }
      : { key: c.key, type: c.type, name: c.name, number: c.number, classRole: c.classRole, extra: c.extra, gender: c.gender, residence: c.residence, photo: c.photo, hasPhoto: !!c.photo };
    setBatch((b) => [...b.filter((x) => x.key !== p.key), p]);
    if (c.templateId) setDesignId(c.templateId);
    setTab("make");
    notify(`${c.name} added. Print to get the same card with the same QR code.`);
  };

  const counts = sum?.counts || {};
  return (
    <Screen>
      <style>{IDC_CSS}</style>
      <PageHeader title="ID cards" Icon={IdCard} desc="Student and staff ID cards in 180 designs with security printing and a QR code that proves each card is genuine. Print on a PVC card printer or on A4." />
      <Toast toast={toast} />
      <MetricStrip loading={!sum} items={[
        { label: "Valid cards", value: counts.active ?? 0, Icon: CheckCircle2 },
        { label: "Students", value: counts.students ?? 0, Icon: Users },
        { label: "Staff", value: counts.staff ?? 0, Icon: UserRound },
        { label: "Cancelled", value: counts.revoked ?? 0, Icon: Ban },
        { label: "Designs", value: TEMPLATES.length, Icon: Palette },
      ]} />
      <div style={{ margin: "16px 0" }}>
        <Tabs value={tab} onChange={setTab} tabs={[
          { key: "make", label: "Make cards", Icon: Printer, count: batch.length || undefined },
          { key: "designs", label: "Designs", Icon: Palette },
          { key: "register", label: "Cards issued", Icon: ListChecks },
          { key: "settings", label: "Settings", Icon: Settings },
        ]} />
      </div>
      {!sum ? <Skeleton h={320} /> : (
        <div style={{ display: "grid", gap: 16 }}>
          {tab === "make" && <MakeTab summary={sum} batch={batch} setBatch={setBatch} designId={designId} setDesignId={setDesignId} assets={assets} notify={notify} onIssued={changed} goDesigns={() => setTab("designs")} />}
          {tab === "designs" && <DesignsTab summary={sum} assets={assets} designId={designId} setDesignId={(id) => { setDesignId(id); }} onSaved={changed} notify={notify} sample={batch[0] || null} />}
          {tab === "register" && <RegisterTab notify={notify} onReprint={reprint} onChanged={changed} />}
          {tab === "settings" && <SettingsTab key={sum.settings?.updatedAt || "s"} settings={sum.settings || {}} school={sum.school || NONE} assets={assets} notify={notify} onSaved={changed} />}
        </div>
      )}
    </Screen>
  );
}

export default function IdCards() {
  return <ConfirmProvider><IdCardsInner /></ConfirmProvider>;
}
