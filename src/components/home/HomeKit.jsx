/* =========================================================================
   HOME KIT (update 69) — the building blocks of the admin, teacher and student home pages.
   Styles: utils/homeStyles.js. Logic (today's lessons, due dates, status words): utils/homeToday.js.
========================================================================= */
import React from "react";
import { Check, Clock, AlertTriangle, Undo2, X, ArrowRight, Circle, CheckCircle2 } from "lucide-react";
import { Skeleton } from "../dashboard/DashboardKit";
import { useHomeStyles } from "../../utils/homeStyles";
import { statusOf } from "../../utils/homeToday";

const CHIP_ICON = { check: Check, clock: Clock, alert: AlertTriangle, undo: Undo2, x: X, arrow: ArrowRight, dot: Circle };

/* Greeting block with a faint colour wash. */
export function Welcome({ eyebrow, title, sub, actions }) {
  useHomeStyles();
  return (
    <header className="hm-welcome dc-rise" style={{ "--d": 0 }}>
      <div style={{ minWidth: 0 }}>
        {eyebrow && <div className="hm-eyebrow">{eyebrow}</div>}
        <h1 className="hm-title">{title}</h1>
        {sub && <div className="hm-sub">{sub}</div>}
      </div>
      {actions && <div className="hm-actions">{actions}</div>}
    </header>
  );
}

/* A status chip: colour + word + icon. status = paid | pending | overdue | soon | unmatched | reversed | failed | done | now | next. */
export function StatusChip({ status, label, tone }) {
  const s = statusOf(status);
  const Icon = CHIP_ICON[s.icon] || Circle;
  return (
    <span className="hm-chip" data-tone={tone || s.tone}>
      <Icon size={s.icon === "dot" ? 7 : 12} strokeWidth={2.4} fill={s.icon === "dot" ? "currentColor" : "none"} aria-hidden="true" />
      {label || s.label}
    </span>
  );
}

/* Up to four solid metric cards: one number, a label, an optional short foot / trend. */
export function StatCards({ items, loading }) {
  useHomeStyles();
  return (
    <div className="hm-stats dc-rise" style={{ "--d": 1 }}>
      {items.map((it) => {
        const Tag = it.onClick ? "button" : "div";
        return (
          <Tag key={it.label} className="hm-stat" {...(it.onClick ? { type: "button", onClick: it.onClick } : {})}>
            <span className="hm-stat-label">{it.label}</span>
            {loading ? <Skeleton w="55%" h={30} style={{ margin: "4px 0" }} /> : (
              <span className="hm-stat-value">{it.value}{it.suffix && <small>{it.suffix}</small>}</span>
            )}
            <span className="hm-stat-foot">
              {!loading && it.trend && <span className="hm-trend" data-tone={it.trend.tone || "muted"}>{it.trend.text}</span>}
              {!loading && it.foot}
            </span>
          </Tag>
        );
      })}
    </div>
  );
}

/* The featured Today card (glass). */
export function TodayCard({ label, Icon, title, meta, actions, empty, children, ariaLabel }) {
  useHomeStyles();
  return (
    <section className="hm-today dc-rise" style={{ "--d": 1 }} aria-label={ariaLabel || label}>
      <div className="hm-today-label">{Icon && <Icon size={15} strokeWidth={2.2} />} {label}</div>
      {title ? <h2 className="hm-today-title">{title}</h2> : <p className="hm-today-empty">{empty}</p>}
      {title && meta && <div className="hm-today-meta">{meta}</div>}
      {actions && <div className="hm-today-actions">{actions}</div>}
      {children && <div className="hm-today-day">{children}</div>}
    </section>
  );
}

/* Short timetable for today. rows from homeToday.dayState(). */
export function DayList({ rows, emptyText = "No lessons today." }) {
  if (!rows || !rows.length) return <div className="dc-muted" style={{ fontSize: 14 }}>{emptyText}</div>;
  return (
    <ol className="hm-day" aria-label="Today's timetable">
      {rows.map((r) => (
        <li key={r.key} data-state={r.state}>
          <span className="hm-day-time">{r.start}{r.end ? `–${r.end}` : ""}</span>
          <span style={{ minWidth: 0 }}>
            <span className="hm-day-title" style={{ display: "block" }}>{r.title}</span>
            {r.detail && <span className="hm-day-detail" style={{ display: "block" }}>{r.detail}</span>}
          </span>
          {r.state === "now" ? <StatusChip status="now" /> : r.state === "next" ? <StatusChip status="next" /> : r.state === "done" ? <StatusChip status="done" /> : <span />}
        </li>
      ))}
    </ol>
  );
}

/* A list of things to do. items: [{ key, title, meta, Icon, tone, count, chip, onClick }] */
export function TaskList({ items, loading, allClear = "Nothing waiting for you." }) {
  if (loading) return <div style={{ display: "grid", gap: 10 }}>{[0, 1, 2].map((i) => <Skeleton key={i} h={44} r={10} />)}</div>;
  if (!items.length) return <div className="hm-allclear"><CheckCircle2 size={18} /> {allClear}</div>;
  return (
    <ul className="hm-tasks">
      {items.map((t) => {
        const Tag = t.onClick ? "button" : "div";
        const { Icon } = t;
        return (
          <li key={t.key}>
            <Tag className="hm-task" {...(t.onClick ? { type: "button", onClick: t.onClick } : {})}>
              {Icon && <span className="hm-task-icon" data-tone={t.tone}><Icon size={16} /></span>}
              <span className="hm-task-text">
                <span className="hm-task-title">{t.title}</span>
                {t.meta && <span className="hm-task-meta">{t.meta}</span>}
              </span>
              {t.chip && <span className="hm-task-chip">{t.chip}</span>}
              {t.count != null && <span className="hm-task-count">{Number(t.count).toLocaleString("en-KE")}</span>}
              {t.onClick && <ArrowRight className="hm-task-go" size={15} style={{ color: "var(--text-muted)", flexShrink: 0 }} aria-hidden="true" />}
            </Tag>
          </li>
        );
      })}
    </ul>
  );
}

/* Segmented switch. options: [{ value, label }] */
export function Segmented({ options, value, onChange, label }) {
  return (
    <div className="hm-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

/* Big shortcut buttons; the one marked main is the strongest. items: [{ key, label, hint, Icon, onClick, main }] */
export function Shortcuts({ items }) {
  if (!items.length) return null;
  return (
    <div className="hm-shortcuts dc-rise" style={{ "--d": 2 }} aria-label="Shortcuts">
      {items.map(({ key, label, hint, Icon, onClick, main }) => (
        <button key={key} type="button" className={`hm-shortcut${main ? " is-main" : ""}`} onClick={onClick}>
          {Icon && <span className="hm-task-icon"><Icon size={17} /></span>}
          <span>{label}{hint && <small>{hint}</small>}</span>
        </button>
      ))}
    </div>
  );
}

/* A heading between home sections. */
export function SectionTitle({ children, hint }) {
  return <h2 className="hm-section-title">{children}{hint && <span>{hint}</span>}</h2>;
}
