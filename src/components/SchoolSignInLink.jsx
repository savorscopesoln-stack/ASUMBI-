import React from "react";
import { School, ArrowRight } from "lucide-react";
import { goToSchoolSignIn } from "../utils/appMode";

/* =========================================================
   WAY BACK TO THE SCHOOL SIGN-IN (update 63)
   Teacher Docs (/schemes) and the contributor marketplace (/contribute) have their
   own accounts. Inside the app, the Teacher Docs card turns the app into the Teacher
   Docs app, and before this the only way back was Account -> "Use the full Doravo
   app", which needs a Teacher Docs login. Now the way back is on the outside:

     variant="bar"   a "School sign-in" button for a top bar (Teacher Docs bar)
     variant="note"  a box under a sign-in form: "Signing in to your school? ..."

   Both need no login and go to /login?app=core (utils/appMode.js SCHOOL_SIGNIN).
========================================================= */
export default function SchoolSignInLink({ variant = "note", what = "Teacher Docs", className = "" }) {
  if (variant === "bar") {
    return (
      <button type="button" className={`td-school ${className}`.trim()} data-guide="school-signin" onClick={() => goToSchoolSignIn()} title="Go back and sign in to your school">
        <School size={15} /> <span className="td-school-long">School sign-in</span><span className="td-school-short">School</span>
      </button>
    );
  }
  return (
    <div className={`school-signin-note ${className}`.trim()} role="note" style={NOTE}>
      <span style={ICON}><School size={18} /></span>
      <span style={{ flex: "1 1 210px", minWidth: 0 }}>
        <b style={{ display: "block" }}>Signing in to your school?</b>
        <span style={{ fontSize: 13, color: "var(--text-muted, #5b6472)" }}>This page is for {what}, not your school account. Go back to the school sign-in.</span>
      </span>
      <button type="button" data-guide="school-signin" onClick={() => goToSchoolSignIn()} style={BTN}>
        School sign-in <ArrowRight size={15} />
      </button>
    </div>
  );
}

const NOTE = { display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "12px 14px", marginTop: 16, borderRadius: 12, border: "1px solid rgba(139,30,45,.25)", background: "rgba(139,30,45,.05)", textAlign: "left" };
const ICON = { display: "inline-flex", alignItems: "center", justifyContent: "center", width: 34, height: 34, borderRadius: 10, background: "rgba(139,30,45,.12)", color: "#8B1E2D", flex: "0 0 auto" };
const BTN = { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, flex: "1 0 auto", height: 38, padding: "0 14px", borderRadius: 10, border: "1px solid #8B1E2D", background: "#8B1E2D", color: "#fff", font: "inherit", fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" };
