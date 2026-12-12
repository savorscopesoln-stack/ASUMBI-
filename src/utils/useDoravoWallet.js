import { useCallback, useEffect, useState } from "react";

/* update 71: load the payer's Doravo wallet ({ balance, minTopup, ledger, ... }) from `path`
   (e.g. "/market/shop/wallet", "/billing/wallet", "/doc-shop/app/wallet", "/live/my/wallet").
   A wallet that cannot load gives { balance: 0, unavailable: true } so the pay box still works with M-Pesa. */
export default function useDoravoWallet(api, path, enabled = true) {
  const [wallet, setWallet] = useState(null);
  const reload = useCallback(async () => {
    if (!enabled || !api || !path) return null;
    try {
      const r = await api.get(path, { params: { t: Date.now() } });
      setWallet(r.data);
      return r.data;
    } catch {
      const w = { balance: 0, minTopup: 100, ledger: [], unavailable: true };
      setWallet(w);
      return w;
    }
  }, [api, path, enabled]);
  useEffect(() => {
    let live = true;
    if (!enabled || !api || !path) return undefined;
    api.get(path, { params: { t: Date.now() } })
      .then((r) => { if (live) setWallet(r.data); })
      .catch(() => { if (live) setWallet({ balance: 0, minTopup: 100, ledger: [], unavailable: true }); });
    return () => { live = false; };
  }, [api, path, enabled]);
  return [wallet, reload];
}
