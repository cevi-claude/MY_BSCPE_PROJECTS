"use client";

import { useEffect, useRef, useState } from "react";
import { formatPeso } from "@/lib/format";

// A peso figure that counts from its previous value to the new one (1 s, ease-out cubic) when it
// changes, e.g. after recording a payment. First render shows the real value; no motion if reduced.
export function CountUp({ cents }: { cents: number }) {
  const [shown, setShown] = useState(cents);
  const from = useRef(cents);
  useEffect(() => {
    const start = from.current;
    from.current = cents;
    if (start === cents) return;
    const ms = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1000;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = ms ? Math.min(1, (t - t0) / ms) : 1;
      setShown(Math.round(start + (cents - start) * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cents]);
  return <>{formatPeso(shown)}</>;
}
