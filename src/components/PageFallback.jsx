import React, { useEffect, useState } from "react";

/* Shown while a page's code chunk is still arriving. Appears only after a short delay, so a
   chunk that was already prefetched (the normal case) never causes a flash. */
export default function PageFallback({ delay = 150 }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), delay);
    return () => clearTimeout(t);
  }, [delay]);
  if (!show) return null;
  return (
    <div role="status" aria-live="polite" style={{ padding: 24, opacity: 0.7, fontSize: 14 }}>
      Loading…
    </div>
  );
}
