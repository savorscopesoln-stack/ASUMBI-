#!/usr/bin/env node
/* Postbuild: bakes the landing page into dist/index.html so crawlers and AI
   engines that do not run JavaScript see real content, the CSS, the title and
   one JSON-LD block. Runs through Vite's SSR loader, so it uses the exact same
   Landing.jsx the browser uses. If SSR fails it still injects the head data and
   exits 0, so a prerender problem never breaks a deploy. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import React from "react";
import { renderToString } from "react-dom/server";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = path.join(root, "dist", "index.html");
if (!fs.existsSync(file)) { console.warn("[prerender] dist/index.html missing, skipped"); process.exit(0); }

let html = fs.readFileSync(file, "utf8");
const vite = await createServer({ root, logLevel: "error", server: { middlewareMode: true }, appType: "custom" });
try {
  const content = await vite.ssrLoadModule("/src/config/landingContent.js");
  const { LANDING_CSS } = await vite.ssrLoadModule("/src/config/landingStyles.js");
  const jsonld = `<script type="application/ld+json" id="landing-jsonld">${JSON.stringify(content.buildJsonLd()).replace(/</g, "\\u003c")}</script>`;
  const css = `<style id="landing-tokens">${LANDING_CSS}</style>`;
  html = html.replace("</head>", `${jsonld}\n${css}\n</head>`);

  try {
    const { default: Landing } = await vite.ssrLoadModule("/src/pages/Landing.jsx");
    const { StaticRouter } = await import("react-router-dom");
    const body = renderToString(React.createElement(StaticRouter, { location: "/" }, React.createElement(Landing)));
    // The same index.html serves every route, so only keep the snapshot on "/".
    const guard = `<script>if(location.pathname!=="/"){var r=document.getElementById("root");r&&(r.innerHTML="");var s=document.getElementById("landing-tokens");s&&s.remove()}</script>`;
    const before = html;
    // Vite moves the module script into <head>, so anchor on </body> instead.
    html = html.replace(/(<div id="root">)[\s\S]*?(<\/div>\s*<\/body>)/, (_, o, c) => `${o}${body}</div>\n    ${guard}\n  </body>`.replace(/<\/body>$/, "</body>"));
    if (html === before) throw new Error("could not find #root to fill");
    console.log("[prerender] landing page baked into dist/index.html");
  } catch (e) {
    console.warn("[prerender] SSR of Landing failed, head data only:", e.message);
  }
  fs.writeFileSync(file, html);
} finally { await vite.close(); }
