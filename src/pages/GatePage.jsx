import React, { useEffect, useMemo, useRef, useState } from "react";
import API from "../api";
import { downloadTablesPdf } from "../utils/pdfExport";
import useSchoolSettings from "../hooks/useSchoolSettings";
import { schoolInfoFromSettings } from "../utils/schoolInfo";
import StudentsOutside from "../components/leaveOut/StudentsOutside";
import { getStoredUser } from "../permissions";
import PickupCheck from "../components/gate/PickupCheck";
import GateVisitors from "../components/gate/GateVisitors";
import useModules from "../hooks/useModules";
import {
  DoorOpen, LogIn, LogOut, CheckCircle2, XCircle, Printer, IdCard, RefreshCw, Users, AlertTriangle,
} from "lucide-react";
import {
  Screen, PageHeader, Panel, Button, Badge, EmptyState, Skeleton, MetricStrip,
} from "../components/dashboard/DashboardKit";

const todayStr = () => new Date().toISOString().slice(0, 10);

export default function GatePage() {
  const visitorsOn = useModules().has("visitors", null, true); // update 95: the Visitor book is its own module
  const { settings: schoolSettings } = useSchoolSettings();
  const schoolInfo = schoolInfoFromSettings(schoolSettings);
  const schoolTitle = (schoolInfo.name || "School").toUpperCase();
  const inputRef = useRef(null);

  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [early, setEarly] = useState(null); // update 91: early return from suspension / expulsion
  const [result, setResult] = useState(null); // { ok, message }
  const [outsideKey, setOutsideKey] = useState(0); // update 89: refresh "Students outside" after each scan
  const [pickup, setPickup] = useState(null); // update 90: { gateCode, info, error } while a pick-up check is needed

  const [date, setDate] = useState(todayStr());
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadReport = async (d) => {
    try {
      setLoading(true);
      const res = await API.get("/gate/report", { params: { date: d } });
      setRows(res.data?.rows || []);
    } catch (err) {
      console.log(err);
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport(date);
    inputRef.current?.focus();
  }, [date]);

  const verify = (e) => {
    e.preventDefault();
    if (!code.trim() || verifying) return;
    runVerify(code.trim(), null);
  };

  // update 90: the gate verify may ask for a pick-up check (pickup_required); the check re-runs it with { pickup }.
  // update 91: a suspended / expelled student coming back early -> EARLY_RETURN; the desk confirms (principal agreed).
  const runVerify = async (gateCode, pickupBody, confirmEarly = false) => {
    setVerifying(true);
    setResult(null);
    setEarly(null);
    try {
      const body = pickupBody ? { code: gateCode, pickup: pickupBody } : { code: gateCode };
      if (confirmEarly) body.confirm_early = true;
      const res = await API.post("/gate/verify", body);
      setPickup(null);
      setResult({ ok: true, message: res.data.message, action: res.data.action, leave: res.data.leave || null });
      setOutsideKey((k) => k + 1);
      // The pass is only ever printed at EXIT, right after verification —
      // never on re-entry. Auto-fire it here for the thermal printer so
      // the gate officer doesn't need an extra click; the manual button
      // below still covers a jam/misfire reprint.
      if (res.data.action === "exit" && res.data.leave) {
        printLeaveOutPass(res.data.leave, "exit");
      }
      if (date === todayStr()) loadReport(date);
    } catch (err) {
      const data = err.response?.data || {};
      if (data.code === "EARLY_RETURN") {
        setPickup(null);
        setEarly({ gateCode, message: data.message });
      } else if (data.pickup_required) {
        // keep the student on screen until the desk has checked the collector
        setPickup({ gateCode, info: data, error: pickupBody ? data.message : "" });
      } else {
        setPickup(null);
        setResult({ ok: false, message: data.message || "Verification failed" });
      }
    } finally {
      setCode("");
      setVerifying(false);
      inputRef.current?.focus();
    }
  };

  const fmtTime = (t) => (t ? new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—");

  const typeLabel = (t) =>
    ({ short_stay: "Short Stay", long: "Long-Stay Leave", emergency: "Emergency Leave" }[t] || t || "—");

  /* ================= OFFICIAL LEAVE-OUT PASS (THERMAL RECEIPT) =================
     Printed ONLY at the moment of EXIT, right after gate-code verification
     succeeds (auto-triggered from verify() below) — never on re-entry. The
     pass is always an "exit pass": even when reprinted later from the
     day's report table, it shows the same exit-time snapshot rather than
     generating a fresh document at re-entry.

     Sized for a thermal receipt printer (58/80mm roll) rather than a full
     sheet — narrow fixed width, high-contrast black/white only (thermal
     heads don't render color or soft shadows), monospace-leaning type for
     legibility at low DPI, and @page { size } so the OS print dialog picks
     the roll width automatically instead of defaulting to A4/Letter.

     Includes every relevant Students-table field the backend now returns:
     name, admission no, class, gender, phone, email, year of study, and
     status — in addition to the leave/gate details. (There is no "hostel"
     column anywhere in the current schema, so it can't be printed; add one
     to the Students table + the /gate SELECTs above if that's needed.) */
  const printLeaveOutPass = (leave) => { // callers also pass "exit"; this pass is exit-only
    if (!leave) return;

    // This document only ever represents the EXIT event. If it's somehow
    // invoked with a reentry-only payload (no exit_time at all), bail —
    // there is nothing to print.
    if (!leave.exit_time) return;

    const win = window.open("", "", "width=420,height=650");

    const exitTime = leave.exit_time ? new Date(leave.exit_time) : null;
    const expectedReturn = leave.expected_return
      ? new Date(leave.expected_return)
      : exitTime && Number(leave.duration) > 0
      ? new Date(exitTime.getTime() + leave.duration * 60000)
      : null;

    const passId = `GP-${leave.id}-${(leave.gate_code || "").slice(-6)}`;
    const verifyCode = (leave.gate_code || "").toUpperCase();

    const fmtT = (d) => (d ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—");
    const fmtD = (d) => (d ? d.toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" }) : "—");
    const durationLabel = (mins) => {
      if (!mins) return "—";
      if (mins < 60) return `${mins} mins`;
      const hrs = mins / 60;
      if (hrs < 24) return `${hrs % 1 === 0 ? hrs : hrs.toFixed(1)} hrs`;
      return `${(hrs / 24).toFixed(1)} days`;
    };

    // Only render rows for fields the student record actually has —
    // a receipt has no room for "N/A" padding.
    const rows = [
      ["Name", leave.student_name],
      ["Adm No", leave.admissionNo],
      ["Class", leave.studentClass],
      ["Gender", leave.gender],
      ["Year", leave.yearOfStudy ? `Year ${leave.yearOfStudy}` : null],
      ["Phone", leave.phone],
      ["Email", leave.email],
      ["Status", leave.studentStatus],
    ].filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== "" && String(v).toLowerCase() !== "unknown");

    const rowsHtml = rows
      .map(([label, value]) => `<div class="row"><span class="rl">${label}</span><span class="rv">${escapeHtml(String(value))}</span></div>`)
      .join("");

    function escapeHtml(s) {
      return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    win.document.write(`
      <html>
      <head>
        <title>Exit Pass — ${leave.student_name || ""}</title>
        <style>
          @page { size: 80mm auto; margin: 0; }
          * { box-sizing: border-box; }
          html, body {
            margin: 0; padding: 0; background: #fff; color: #000;
            font-family: 'Courier New', ui-monospace, monospace;
          }
          .receipt { width: 76mm; margin: 0 auto; padding: 3mm 3mm 6mm; }
          .center { text-align: center; }
          .school { margin: 0; font-size: 15px; font-weight: 700; letter-spacing: 0.5px; }
          .sub { margin: 2px 0 0; font-size: 9.5px; }
          .title {
            margin: 6px 0 0; font-size: 11px; font-weight: 700; letter-spacing: 1px;
            text-transform: uppercase; border-top: 1px dashed #000; border-bottom: 1px dashed #000;
            padding: 4px 0;
          }
          .metaLine { display: flex; justify-content: space-between; font-size: 10px; margin-top: 4px; }
          .section { margin-top: 8px; }
          .sectionTitle {
            font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;
            border-bottom: 1px dashed #000; padding-bottom: 3px; margin-bottom: 4px;
          }
          .row { display: flex; justify-content: space-between; gap: 8px; font-size: 11px; padding: 1.5px 0; }
          .rl { color: #333; }
          .rv { font-weight: 700; text-align: right; max-width: 46mm; word-break: break-word; }
          .timeGrid { display: flex; justify-content: space-between; margin-top: 8px; border-top: 1px dashed #000; padding-top: 6px; }
          .timeBox { text-align: center; flex: 1; }
          .timeLabel { font-size: 9px; text-transform: uppercase; letter-spacing: 0.5px; }
          .timeValue { font-size: 16px; font-weight: 600; margin-top: 2px; }
          .timeSub { font-size: 8.5px; margin-top: 1px; }
          .codeBlock {
            margin-top: 10px; text-align: center; border: 1px dashed #000; padding: 6px 4px;
            font-size: 15px; font-weight: 600; letter-spacing: 3px;
          }
          .codeLabel { font-size: 8.5px; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 3px; }
          .notice { margin-top: 8px; font-size: 8.5px; line-height: 1.4; text-align: center; }
          .signArea { margin-top: 14px; border-top: 1px dashed #000; padding-top: 10px; }
          .signLine { border-bottom: 1px solid #000; margin: 14px 6px 3px; }
          .signLabel { font-size: 8.5px; text-align: center; }
          .footer { margin-top: 10px; font-size: 8px; text-align: center; line-height: 1.5; }
          @media print { .receipt { padding-bottom: 2mm; } }
        </style>
      </head>
      <body>
        <div class="receipt">
          <div class="center">
            <h1 class="school">${schoolTitle}</h1>
            <p class="sub">Gate &amp; Leave-Out Verification</p>
          </div>
          <div class="title center">Official Exit Pass</div>

          <div class="metaLine"><span>Pass No</span><span>${passId}</span></div>
          <div class="metaLine"><span>Issued</span><span>${fmtD(new Date())} ${fmtT(new Date())}</span></div>
          <div class="metaLine"><span>Leave Type</span><span>${typeLabel(leave.leave_type)}</span></div>

          <div class="section">
            <div class="sectionTitle">Student Details</div>
            ${rowsHtml}
          </div>

          ${leave.pickup ? `<div class="section">
            <div class="sectionTitle">Collected By</div>
            <div style="font-size: 11px;">${leave.pickup.method === "code"
              ? "Parent's SMS pick-up code checked"
              : `${escapeHtml(leave.pickup.name || "—")} (${escapeHtml(leave.pickup.relation || "—")}), ID ${escapeHtml(leave.pickup.id_no || "—")}${leave.pickup.phone ? `, ${escapeHtml(leave.pickup.phone)}` : ""}`}</div>
          </div>` : ""}

          <div class="section">
            <div class="sectionTitle">Reason</div>
            <div style="font-size: 11px;">${escapeHtml(leave.reason || "—")}</div>
          </div>

          <div class="timeGrid">
            <div class="timeBox">
              <div class="timeLabel">Time Out</div>
              <div class="timeValue">${fmtT(exitTime)}</div>
              <div class="timeSub">${fmtD(exitTime)}</div>
            </div>
            <div class="timeBox">
              <div class="timeLabel">Expected In</div>
              <div class="timeValue">${fmtT(expectedReturn)}</div>
              <div class="timeSub">${durationLabel(leave.duration)}</div>
            </div>
          </div>

          <div class="codeBlock">
            <div class="codeLabel">Gate Verification Code</div>
            ${verifyCode || "—"}
          </div>

          <div class="notice">
            Valid only for the named student within the approved leave window.
            Present on request while off campus. Verified by ${escapeHtml(leave.verified_by || "gate staff")}.
          </div>

          <div class="signArea">
            <div class="signLine"></div>
            <div class="signLabel">Student / Guardian Signature</div>
            <div class="signLine"></div>
            <div class="signLabel">Gate Officer</div>
          </div>

          <div class="footer">
            ${schoolInfo.name || "School"} — Gate Desk<br/>
            This is a system-generated pass. Unauthorized duplication or
            alteration invalidates it immediately.
          </div>
        </div>
        <script>window.onload = function(){ window.print(); };</script>
      </body>
      </html>
    `);

    win.document.close();
  };

  // Update 19: the day's gate report is a house-style PDF (server-drawn and registered, LS-;
  // browser copy when offline). The 80 mm pass above stays a thermal-printer slip.
  const printReport = async () => {
    const st = (r) => (r.gate_status === "returned" ? "Returned" : r.gate_status === "out" ? "Out" : "—");
    try {
      await downloadTablesPdf({
        title: "Gate report", subtitle: `${date} · ${rows.length} record(s)`, filename: `gate-report-${date}`, orientation: "landscape",
        sections: [{ head: ["Student", "Admission no.", "Class", "Leave type", "Exit", "Re-entry", "Status"],
          body: rows.map((r) => [r.student_name || "—", r.admissionNo || "—", r.studentClass || "—", r.leave_type || "—", fmtTime(r.exit_time), fmtTime(r.reentry_time), st(r)]) }],
      });
    } catch { /* already fell back to the browser copy */ }
  };


  const counts = useMemo(() => ({
    out: rows.filter((r) => r.gate_status === "out").length,
    returned: rows.filter((r) => r.gate_status === "returned").length,
  }), [rows]);

  return (
    <Screen>
      <PageHeader
        title="Gate"
        Icon={DoorOpen}
        desc="Verify leave gate codes and record exit and re-entry times."
      />

      <Panel title="Verify a gate code" delay={0} style={{ marginBottom: 20 }}>
        <form onSubmit={verify} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <input
            ref={inputRef}
            className="dc-input"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Enter code"
            aria-label="Gate code"
            autoFocus
            autoComplete="off"
            style={{ flex: "1 1 260px", height: 48, fontSize: 18, letterSpacing: "0.2em", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}
          />
          <button type="submit" className="dc-btn dc-btn-primary" style={{ height: 48, padding: "0 22px" }} disabled={verifying || !code.trim()}>
            {verifying ? <span className="dc-spin" style={{ display: "inline-flex" }}><RefreshCw size={15} /></span> : <CheckCircle2 size={15} />}
            Verify
          </button>
        </form>

        {result && (
          <div
            className="dc-inline"
            data-tone={result.ok ? undefined : "danger"}
            role="status"
            style={{ marginTop: 14, flexWrap: "wrap", ...(result.ok ? { background: "var(--success-tint)", borderColor: "color-mix(in srgb, var(--success) 35%, transparent)" } : null) }}
          >
            {result.ok ? <CheckCircle2 size={16} color="var(--success)" /> : <XCircle size={16} color="var(--destructive)" />}
            <span style={{ flex: 1, fontWeight: 500 }}>{result.message}</span>
            {result.ok && result.leave && result.action === "exit" && (
              <Button size="sm" Icon={IdCard} onClick={() => printLeaveOutPass(result.leave, "exit")}>Reprint exit pass</Button>
            )}
          </div>
        )}
      </Panel>

      {/* update 90: safe pick-up check (school setting) before a student goes out */}
      {early && (
        <Panel title="Coming back early" Icon={AlertTriangle} style={{ marginBottom: 20 }}>
          <div className="dc-inline" data-tone="danger" role="alert"><AlertTriangle size={16} /><span style={{ fontWeight: 500 }}>{early.message}</span></div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
            <Button onClick={() => { setEarly(null); inputRef.current?.focus(); }}>Do not let in</Button>
            <Button variant="danger" onClick={() => runVerify(early.gateCode, null, true)} disabled={verifying}>Principal agreed: record re-entry</Button>
          </div>
        </Panel>
      )}
      {pickup && (
        <PickupCheck
          key={pickup.gateCode}
          gateCode={pickup.gateCode}
          info={pickup.info}
          error={pickup.error}
          busy={verifying}
          onVerify={(body) => runVerify(pickup.gateCode, body)}
          onCancel={() => { setPickup(null); inputRef.current?.focus(); }}
        />
      )}

      {/* update 89: everyone outside with a live countdown; hidden when Leave-outs is switched off */}
      <StudentsOutside refreshKey={outsideKey} showCounts={String(getStoredUser()?.role || "").toLowerCase() !== "sub_admin_2"} />

      <MetricStrip
        delay={1}
        loading={loading}
        items={[
          { label: "Gate movements", value: rows.length, Icon: Users, foot: date === todayStr() ? "Today" : date },
          { label: "Currently out", value: counts.out, Icon: LogOut, foot: "Not yet back" },
          { label: "Returned", value: counts.returned, Icon: LogIn, foot: rows.length ? `${Math.round((counts.returned / rows.length) * 100)}% of movements` : "—" },
        ]}
      />

      <Panel
        title="Gate register"
        desc={date === todayStr() ? "Today" : new Date(date).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        delay={2}
        actions={
          <>
            <input type="date" className="dc-input" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Report date" style={{ width: 170 }} />
            {date !== todayStr() && <Button onClick={() => setDate(todayStr())}>Today</Button>}
            <Button Icon={Printer} onClick={printReport} disabled={loading || rows.length === 0}>Print report</Button>
          </>
        }
      >
        {loading ? (
          <div style={{ display: "grid", gap: 12 }}>
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} h={22} />)}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState Icon={DoorOpen} title="No gate activity for this day" />
        ) : (
          <div className="dc-table-wrap">
            <table className="dc-table" aria-label={`Gate register ${date}`}>
              <thead>
                <tr>
                  <th>Student</th><th>Admission no.</th><th>Class</th><th>Leave type</th><th>Exit</th><th>Re-entry</th><th>Status</th><th style={{ width: 1 }}>Pass</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 500 }}>{r.student_name || "—"}</td>
                    <td className="dc-num dc-muted">{r.admissionNo || "—"}</td>
                    <td>{r.studentClass || "—"}</td>
                    <td>{typeLabel(r.leave_type)}</td>
                    <td className="dc-num">{fmtTime(r.exit_time)}</td>
                    <td className="dc-num">{fmtTime(r.reentry_time)}</td>
                    <td>
                      {r.gate_status === "returned" ? <Badge tone="success"><LogIn size={11} /> Returned</Badge>
                        : r.gate_status === "out" ? <Badge tone="warning"><LogOut size={11} /> Out</Badge>
                        : <span className="dc-muted">—</span>}
                    </td>
                    <td>
                      {r.exit_time ? (
                        <button
                          type="button"
                          className="dc-icon-btn"
                          style={{ width: 30, height: 30 }}
                          title="Reprint exit pass"
                          aria-label={`Reprint exit pass for ${r.student_name}`}
                          onClick={() =>
                            printLeaveOutPass(
                              {
                                id: r.id,
                                gate_code: r.gate_code,
                                reason: r.reason,
                                leave_type: r.leave_type,
                                duration: r.duration,
                                student_name: r.student_name,
                                admissionNo: r.admissionNo,
                                studentClass: r.studentClass,
                                gender: r.gender,
                                phone: r.phone,
                                email: r.email,
                                yearOfStudy: r.yearOfStudy,
                                studentStatus: r.studentStatus,
                                exit_time: r.exit_time,
                                verified_by: r.exit_verified_by_name,
                                pickup: r.pickup_method ? { method: r.pickup_method, name: r.collected_by_name, id_no: r.collected_by_id_no, relation: r.collected_by_relation } : null,
                              },
                              "exit"
                            )
                          }
                        >
                          <Printer size={14} />
                        </button>
                      ) : <span className="dc-muted">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* update 90: visitor log. update 95: only while the Visitor book module is licensed */}
      {visitorsOn && <GateVisitors />}
    </Screen>
  );
}
