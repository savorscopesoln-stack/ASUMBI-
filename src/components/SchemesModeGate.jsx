import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { syncAppMode, allowedInSchemes, SCHEMES_HOME } from "../utils/appMode";

/* =========================================================
   SCHEMES MODE GATE (update 44) — utils/appMode.js
   Wraps the routes. Inside a Doravo app set up from www.doravocore.co.ke/schemes,
   only Teacher Docs and the contributor marketplace open; anything else (the school
   sign-in, dashboards, the marketing pages) goes to /schemes. Everywhere else it
   does nothing.
========================================================= */
export default function SchemesModeGate({ children }) {
  const { pathname, search } = useLocation();
  const mode = syncAppMode(search);
  if (mode === "schemes" && !allowedInSchemes(pathname)) return <Navigate to={SCHEMES_HOME} replace />;
  return children;
}
