import { useEffect, useState } from "react";

/* Update 89: a clock that ticks every `everyMs` (default 1 s), for live countdowns.
   Pass active=false to stop ticking (e.g. nobody is outside). */
export default function useNow(everyMs = 1000, active = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs, active]);
  return now;
}
