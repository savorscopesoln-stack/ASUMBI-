/* Shared look of the marks pages (admin MarksEntry, teacher TeacherPaperMarks, PaperMarksEntry). */
export const ME_CSS = `
.me-steps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin-bottom: 20px; }
.me-step-n { width: 22px; height: 22px; border-radius: 50%; display: inline-grid; place-items: center; font-size: 11.5px; font-weight: 600; background: var(--hover); color: var(--text-secondary); border: 1px solid var(--border); flex: none; }
.me-step-n[data-done="true"] { background: var(--success-tint); color: var(--success); border-color: color-mix(in srgb, var(--success) 40%, transparent); }
.me-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.me-chip { height: 32px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--border); background: var(--card); color: var(--text); font-size: 13px; font-weight: 500; font-family: inherit; cursor: pointer; transition: border-color .15s ease, background-color .15s ease; }
.me-chip:hover { border-color: var(--border-strong); background: var(--hover); }
.me-chip[aria-pressed="true"] { border-color: var(--primary); background: var(--primary-tint); color: var(--primary); }
.me-chip.me-item { height: auto; min-height: 52px; padding: 8px 14px; display: inline-flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 2px; text-align: left; }
.me-table th.dc-num, .me-table td.dc-num { text-align: right; }
.me-score { width: 96px; height: 32px; text-align: right; font-variant-numeric: tabular-nums; }
.me-tools { display: flex; gap: 8px; flex-wrap: wrap; }
@media (max-width: 960px) { .me-steps { grid-template-columns: minmax(0, 1fr); } }
`;
