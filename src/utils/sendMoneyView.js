/* update 72 — helpers for "Send by M-Pesa" (components/finance/SendMoneyDialog.jsx). */
import { useCallback, useEffect, useState } from "react";

export const SENDOUT_TONE = { sending: "warning", waiting: "warning", unknown: "warning", paid: "success", failed: "danger" };
export const kshOut = (n) => `KSh ${Number(n || 0).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
export const sendErr = (e, fb = "Something went wrong. Try again.") => e?.response?.data?.message || fb;

/** The latest M-Pesa payment for each row: { [ref]: sendout }. Rows with no payment are missing. */
export function latestByRef(list) {
  const out = {};
  for (const s of list || []) if (!out[s.ref] || s.id > out[s.ref].id) out[s.ref] = s;
  return out;
}

/** Load the payments for the rows on screen. `refs` is an array of ids; returns [map, reload]. */
export function useSendouts(api, area, refs) {
  const key = (refs || []).map(String).join(",");
  const [map, setMap] = useState({});
  const load = useCallback(() => {
    if (!key) return Promise.resolve();
    return api.get("/finance/send-money", { params: { area, refs: key } }).then((r) => setMap(latestByRef(r.data.sendouts))).catch(() => {});
  }, [api, area, key]);
  useEffect(() => { load(); }, [load]);
  return [key ? map : {}, load];
}
