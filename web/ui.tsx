import React, { useEffect, useRef, useState } from "react";
import { money } from "./money";

export type Notify = (kind: "ok" | "error" | "info", text: string) => void;

/** Counts smoothly from the previous value to the new one. */
export function AnimatedMoney({ cents }: { cents: number }) {
  const [shown, setShown] = useState(cents);
  const from = useRef(cents);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || a === cents) { setShown(cents); from.current = cents; return; }
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 450);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = Math.round(a + (cents - a) * eased);
      setShown(v);
      from.current = v;
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cents]);
  return <>{money(shown)}</>;
}

export function StockChip({ stock }: { stock: number }) {
  if (stock === 0) return <span className="chip chip-out">Out of stock</span>;
  if (stock <= 5) return <span className="chip chip-low">Only {stock} left</span>;
  return <span className="chip chip-ok">{stock} in stock</span>;
}

export function Toasts({ toasts }: { toasts: { id: number; kind: string; text: string }[] }) {
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`}>
          <span className="toast-dot" />
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title, hint, children }: { title: string; hint: string; children?: React.ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-art" aria-hidden>
        <span /><span /><span />
      </div>
      <h3>{title}</h3>
      <p>{hint}</p>
      <div className="empty-actions">{children}</div>
    </div>
  );
}
