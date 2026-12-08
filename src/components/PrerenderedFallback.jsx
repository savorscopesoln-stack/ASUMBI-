import React from "react";
import PageFallback from "./PageFallback";

/* =========================================================
   <PrerenderedFallback /> (update 39, slow internet)
   The public pages ("/", /features/<slug>, /plans) arrive as finished HTML (scripts/prerender-landing.mjs).
   Their code is now a separate download, so people who are already signed in do not download the marketing
   pages every time the app opens. While that code is still on its way, this keeps showing the page exactly as
   it arrived (saved by utils/prerendered.js before React starts) instead of a loading screen. When there is no saved
   copy (the visitor came from another page inside the app) it is the normal page skeleton.
========================================================= */
export default function PrerenderedFallback() {
  const html = typeof window !== "undefined" ? window.__doravoPrerendered : "";
  if (!html) return <PageFallback />;
  return <div style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: html }} />;
}
