import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import { Download, ImagePlus, Trash2, Image as ImageIcon } from "lucide-react";
import { Panel, Button, Switch, TopActions } from "../dashboard/DashboardKit";
import { renderPoster, PRESETS, SIZES, SIZE_IDS, DESIGNS, exportSize, approxMeasure, presetsForSize } from "../../festive/posters.js";
import { LOOKS, LOOK_IDS } from "../../festive/looks.js";
import { loadPosterFonts, canvasMeasurer, svgToBlob, saveBlob, readLogo, urlToDataUrl, posterFileName } from "../../festive/posterExport.js";

/* =========================================================================
   Finance → Festive themes → Posters (update 51)
   40 designs (update 56: 30 new ones, posterDesigns2.js), 60 ready-made posters, every design in 6 sizes:
   square, portrait, story, landscape, banner and A4 print. Edit the words and the
   name, add a logo, then download an HD PNG or JPG to share on WhatsApp,
   Facebook, X or the notice board. Everything is drawn on this computer.
========================================================================= */
const CSS = `
.ps-wrap { display: grid; grid-template-columns: minmax(260px, 340px) 1fr; gap: 16px; align-items: start; }
@media (max-width: 980px) { .ps-wrap { grid-template-columns: 1fr; } }
.ps-form { display: grid; gap: 10px; }
.ps-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
.ps-chip { border: 1px solid var(--border); background: var(--surface, #fff); color: var(--text-secondary); border-radius: 999px; padding: 5px 12px; font: inherit; font-size: 12.5px; cursor: pointer; }
.ps-chip[aria-pressed="true"] { background: var(--primary, #8B1E2D); border-color: var(--primary, #8B1E2D); color: #fff; }
.ps-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
.ps-card { display: flex; flex-direction: column; gap: 6px; padding: 8px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface, #fff); cursor: pointer; text-align: left; font: inherit; color: inherit; }
.ps-card[aria-pressed="true"] { border-color: var(--primary, #8B1E2D); box-shadow: 0 0 0 2px color-mix(in srgb, var(--primary, #8B1E2D) 35%, transparent); }
.ps-thumb { display: flex; align-items: center; justify-content: center; height: 150px; background: var(--surface-2, #f4f2ef); border-radius: 8px; overflow: hidden; }
.ps-thumb svg { max-width: 100%; max-height: 150px; width: auto; height: auto; display: block; box-shadow: 0 2px 8px rgba(0,0,0,.18); }
.ps-card small { color: var(--text-muted); font-size: 11.5px; }
.ps-card b { font-size: 12.5px; font-weight: 600; }
.ps-big { display: flex; align-items: center; justify-content: center; background: var(--surface-2, #f4f2ef); border-radius: 12px; padding: 14px; min-height: 280px; }
.ps-big svg { max-width: 100%; max-height: 62vh; width: auto; height: auto; display: block; box-shadow: 0 8px 28px rgba(0,0,0,.22); border-radius: 4px; }
.ps-logo { display: flex; align-items: center; gap: 10px; }
.ps-logo img { width: 44px; height: 44px; object-fit: contain; border: 1px solid var(--border); border-radius: 8px; background: #fff; }
`;
const SIZE_LABEL = { square: "Square", portrait: "Portrait", story: "Story", landscape: "Landscape", banner: "Link banner", a4: "A4 print" };
const SIZE_USE = { square: "Instagram, Facebook, WhatsApp", portrait: "Instagram and Facebook feed", story: "WhatsApp status, stories", landscape: "Screens, X, YouTube", banner: "Website and link previews", a4: "Print for the notice board" };
const DESIGN_LABEL = Object.fromEntries(DESIGNS.map((d) => [d.id, d.name || d.id]));
const fill = (t, y) => String(t || "").replace(/\{year\}/g, String(y));

function Field({ label, hint, children }) {
  return <label className="dc-field"><span className="dc-field-label">{label}</span>{children}{hint && <span style={{ color: "var(--text-muted)", fontSize: 12 }}>{hint}</span>}</label>;
}

const Thumb = memo(function Thumb({ n, design, size, opts, selected, onPick }) {
  const svg = useMemo(() => renderPoster({ ...opts, design, size, idPrefix: `t${n}_` }), [opts, design, size, n]);
  return (
    <button type="button" className="ps-card" aria-pressed={selected} onClick={() => onPick(design, size)} data-poster={n}>
      <div className="ps-thumb" dangerouslySetInnerHTML={{ __html: svg }} />
      <b>{n}. {DESIGN_LABEL[design]}</b>
      <small>{SIZE_LABEL[size]} · {SIZES[size].w}×{SIZES[size].h}</small>
    </button>
  );
});

export default function PosterStudio({ view, notify }) {
  const year = +(view?.today || new Date().toISOString()).slice(0, 4);
  const startLook = view?.active?.look || view?.upcoming?.[0]?.id || "christmas";
  const settingsFor = (id) => view?.settings?.festivals?.[id];
  const textFor = (id) => {
    const s = settingsFor(id); const y = id === "newyear" && new Date().getMonth() === 11 ? year + 1 : year;
    return { greeting: fill(s?.greeting, y) || LOOKS[id]?.label || "", sub: fill(s?.sub, y) || "" };
  };
  const [look, setLook] = useState(LOOKS[startLook] ? startLook : "christmas");
  const [txt, setTxt] = useState(() => ({ ...textFor(LOOKS[startLook] ? startLook : "christmas"), kicker: "", from: "From all of us at Doravo Core" }));
  const [brand, setBrand] = useState({ show: true, name: "Doravo Core", site: "doravocore.co.ke", logo: "" });
  const [sizeFilter, setSizeFilter] = useState("all");
  const [pick, setPick] = useState({ design: PRESETS[0].design, size: PRESETS[0].size });
  const [fonts, setFonts] = useState(null);
  const [busy, setBusy] = useState("");
  const fileRef = useRef(null);

  useEffect(() => {
    let alive = true;
    loadPosterFonts().then((f) => { if (alive) setFonts({ css: f.css, measure: canvasMeasurer() }); });
    urlToDataUrl("/assets/doravo-core-lockup.png") /* update 56: the square Doravo mark (doravo-icon.png is the wide wordmark) */.then((logo) => { if (alive && logo) setBrand((b) => (b.logo ? b : { ...b, logo })); });
    return () => { alive = false; };
  }, []);

  const changeLook = (id) => { setLook(id); setTxt((t) => ({ ...t, ...textFor(id), kicker: "" })); };
  const opts = useMemo(() => ({
    look, greeting: txt.greeting, sub: txt.sub, from: txt.from, kicker: txt.kicker.trim() ? txt.kicker : undefined,
    brand, measure: fonts ? fonts.measure : approxMeasure,
  }), [look, txt, brand, fonts]);
  const presets = presetsForSize(sizeFilter); // update 56: a size shows all 40 designs in that size
  const bigSvg = useMemo(() => renderPoster({ ...opts, ...pick, idPrefix: "big_" }), [opts, pick]);
  const ex = exportSize(pick.size);

  const download = async (kind) => {
    setBusy(kind);
    try {
      const f = fonts || await loadPosterFonts().then((x) => ({ css: x.css, measure: canvasMeasurer() }));
      const svg = renderPoster({ ...opts, ...pick, measure: f.measure, fontCss: f.css, grain: true, idPrefix: "x_" });
      const type = kind === "jpg" ? "image/jpeg" : "image/png";
      const blob = await svgToBlob(svg, ex.w, ex.h, type, 0.93);
      saveBlob(blob, posterFileName(look, pick.design, pick.size, kind));
      notify && notify(`Poster saved (${ex.w} × ${ex.h} px ${kind.toUpperCase()}).`);
    } catch (e) { notify && notify(e.message || "Could not make the poster.", "error"); }
    setBusy("");
  };
  const onLogo = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try { const logo = await readLogo(file); setBrand((b) => ({ ...b, logo, show: true })); } catch (err) { notify && notify(err.message, "error"); }
  };

  return (
    <>
      <style>{CSS}</style>
      <TopActions>
        <Button Icon={Download} variant="primary" loading={busy === "png"} disabled={!!busy} onClick={() => download("png")}>Download PNG</Button>
        <Button Icon={Download} loading={busy === "jpg"} disabled={!!busy} onClick={() => download("jpg")}>Download JPG</Button>
      </TopActions>
      <div className="ps-wrap">
        <Panel title="Words and name" Icon={ImageIcon} desc="Pick the festival, edit the words, then pick a design.">
          <div className="ps-form">
            <Field label="Festival">
              <select className="dc-input" value={look} onChange={(e) => changeLook(e.target.value)} data-testid="poster-look">
                {LOOK_IDS.map((id) => <option key={id} value={id}>{LOOKS[id].label}</option>)}
              </select>
            </Field>
            <Field label="Greeting" hint="The big words"><input className="dc-input" value={txt.greeting} maxLength={60} onChange={(e) => setTxt({ ...txt, greeting: e.target.value })} /></Field>
            <Field label="Message"><textarea className="dc-input" rows={2} value={txt.sub} maxLength={140} onChange={(e) => setTxt({ ...txt, sub: e.target.value })} /></Field>
            <Field label="Small line above" hint={`Empty uses "${LOOKS[look].kicker}"`}><input className="dc-input" value={txt.kicker} maxLength={40} placeholder={LOOKS[look].kicker} onChange={(e) => setTxt({ ...txt, kicker: e.target.value })} /></Field>
            <Field label="Signed"><input className="dc-input" value={txt.from} maxLength={70} onChange={(e) => setTxt({ ...txt, from: e.target.value })} /></Field>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}><Switch checked={brand.show} onChange={(v) => setBrand({ ...brand, show: !!v })} label="Show name and logo" /><span>Show name and logo</span></div>
            {brand.show && <>
              <Field label="Name"><input className="dc-input" value={brand.name} maxLength={60} onChange={(e) => setBrand({ ...brand, name: e.target.value })} /></Field>
              <Field label="Website or phone"><input className="dc-input" value={brand.site} maxLength={60} onChange={(e) => setBrand({ ...brand, site: e.target.value })} /></Field>
              <div className="ps-logo">
                {brand.logo ? <img src={brand.logo} alt="Logo" /> : null}
                <Button size="sm" Icon={ImagePlus} onClick={() => fileRef.current && fileRef.current.click()}>{brand.logo ? "Change logo" : "Add logo"}</Button>
                {brand.logo ? <Button size="sm" Icon={Trash2} onClick={() => setBrand({ ...brand, logo: "" })}>Remove</Button> : null}
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={onLogo} />
              </div>
            </>}
          </div>
        </Panel>
        <Panel title={`${DESIGN_LABEL[pick.design]} · ${SIZE_LABEL[pick.size]}`} desc={`${SIZE_USE[pick.size]}. Downloads at ${ex.w} × ${ex.h} px.`}>
          <div className="ps-chips" role="group" aria-label="Size of the chosen design">
            {SIZE_IDS.map((id) => <button key={id} type="button" className="ps-chip" aria-pressed={pick.size === id} onClick={() => setPick({ ...pick, size: id })}>{SIZE_LABEL[id]}</button>)}
          </div>
          <div className="ps-big" data-testid="poster-preview" dangerouslySetInnerHTML={{ __html: bigSvg }} />
        </Panel>
      </div>
      <Panel title={sizeFilter === "all" ? `${PRESETS.length} ready-made posters` : `${DESIGNS.length} designs · ${SIZE_LABEL[sizeFilter]}`} desc={`${DESIGNS.length} designs, each in every size. Press one to use it. The words above and the Doravo logo and name go on every design.`} style={{ marginTop: 14 }}>
        <div className="ps-chips" role="group" aria-label="Show sizes">
          <button type="button" className="ps-chip" aria-pressed={sizeFilter === "all"} onClick={() => setSizeFilter("all")}>All sizes</button>
          {SIZE_IDS.map((id) => <button key={id} type="button" className="ps-chip" aria-pressed={sizeFilter === id} onClick={() => setSizeFilter(id)}>{SIZE_LABEL[id]}</button>)}
        </div>
        <div className="ps-grid">
          {presets.map((p) => <Thumb key={p.n} n={p.n} design={p.design} size={p.size} opts={opts} selected={pick.design === p.design && pick.size === p.size} onPick={(design, size) => setPick({ design, size })} />)}
        </div>
      </Panel>
    </>
  );
}
