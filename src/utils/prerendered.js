/* Update 39: main.jsx saves the pre-rendered public page before React starts, so components/PrerenderedFallback.jsx
   can keep showing it while the page's code downloads. */
export function savePrerenderedHtml() {
  try {
    const el = document.getElementById("root");
    const html = el ? el.innerHTML : "";
    // only real page content: the empty SPA shell has nothing (or only whitespace / a comment) in #root
    if (html && html.replace(/<!--[\s\S]*?-->/g, "").trim().length > 200) window.__doravoPrerendered = html;
  } catch { /* no DOM */ }
}
