import React, { useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError, type Item } from "./api";
import { money } from "./money";
import { AnimatedMoney, EmptyState, StockChip, type Notify } from "./ui";

interface Props {
  items: Item[];
  onSaved: () => void;
  notify: Notify;
  onLoadSamples: () => void;
  goInventory: () => void;
}

export function Counter({ items, onSaved, notify, onLoadSamples, goInventory }: Props) {
  const [cart, setCart] = useState<Record<number, number>>({});
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ message: string; ids: number[] } | null>(null);
  const [shaking, setShaking] = useState(false);
  const shake = () => { setShaking(false); requestAnimationFrame(() => { setShaking(true); setTimeout(() => setShaking(false), 500); }); };
  const [flash, setFlash] = useState<number | null>(null);
  const [done, setDone] = useState<{ id: number; total: number } | null>(null);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT") { e.preventDefault(); search.current?.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const visible = useMemo(
    () => items.filter((i) => i.name.toLowerCase().includes(q.trim().toLowerCase())),
    [items, q]
  );
  const lines = items.filter((i) => cart[i.id] > 0);
  const total = lines.reduce((s, i) => s + i.priceCents * cart[i.id], 0);
  const units = lines.reduce((s, i) => s + cart[i.id], 0);

  const bump = (id: number) => { setFlash(id); setTimeout(() => setFlash((f) => (f === id ? null : f)), 400); };

  const add = (item: Item) => {
    setProblem(null);
    const have = cart[item.id] ?? 0;
    if (have >= item.stock) {
      notify("error", item.stock === 0 ? `${item.name} is out of stock` : `Only ${item.stock} ${item.name} in stock`);
      shake();
      return;
    }
    setCart({ ...cart, [item.id]: have + 1 });
    bump(item.id);
  };
  const setQty = (item: Item, qty: number) => {
    setProblem(null);
    if (qty <= 0) { const { [item.id]: _, ...rest } = cart; setCart(rest); return; }
    if (qty > item.stock) { notify("error", `Only ${item.stock} ${item.name} in stock`); return; }
    setCart({ ...cart, [item.id]: qty });
  };

  const charge = async () => {
    if (!lines.length || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const bill = await api<{ id: number; totalCents: number }>("/api/bills", "POST", {
        lines: lines.map((i) => ({ itemId: i.id, quantity: cart[i.id] })),
      });
      setDone({ id: bill.id, total: bill.totalCents });
      setCart({});
      onSaved();
      setTimeout(() => setDone(null), 2300);
    } catch (e) {
      const err = e as ApiError;
      if (err.shortages?.length) {
        setProblem({
          message: "Bill not saved. Nothing was changed.",
          ids: err.shortages.map((s) => s.itemId),
        });
        err.shortages.forEach((s) => notify("error", `${s.name}: you asked for ${s.requested}, only ${s.available} left`));
        shake();
        onSaved(); // stock may have changed elsewhere; refresh so the screen is truthful
      } else notify("error", err.message);
    } finally { setBusy(false); }
  };

  if (items.length === 0)
    return (
      <EmptyState title="Your shelves are empty" hint="Add your first item, or load a few sample items to try the counter.">
        <button className="btn btn-primary" onClick={goInventory}>Add an item</button>
        <button className="btn btn-ghost" onClick={onLoadSamples}>Load sample items</button>
      </EmptyState>
    );

  return (
    <div className="counter">
      <section className="catalog">
        <div className="searchbar">
          <svg viewBox="0 0 24 24" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input ref={search} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search items…  (press / )" aria-label="Search items" />
        </div>
        <div className="grid">
          {visible.map((i, idx) => (
            <button
              key={i.id}
              className={`card ${i.stock === 0 ? "is-out" : ""} ${flash === i.id ? "pop" : ""}`}
              style={{ ["--i" as any]: Math.min(idx, 14) }}
              onClick={() => add(i)}
              disabled={i.stock === 0}
            >
              {cart[i.id] > 0 && <span key={cart[i.id]} className="badge-qty">{cart[i.id]}</span>}
              <span className="card-name">{i.name}</span>
              <span className="card-price">{money(i.priceCents)}</span>
              {i.stock > 0 && cart[i.id] === i.stock ? (
                <span className="chip chip-low">All {i.stock} in this bill</span>
              ) : (
                <StockChip stock={i.stock - (cart[i.id] ?? 0)} />
              )}
            </button>
          ))}
          {visible.length === 0 && <p className="muted nores">No items match “{q}”.</p>}
        </div>
      </section>

      <aside className={`cart ${shaking ? "shaking" : ""}`}>
        <div className="cart-head">
          <h2>Current bill</h2>
          {lines.length > 0 && <button className="link" onClick={() => { setCart({}); setProblem(null); }}>Clear</button>}
        </div>

        {lines.length === 0 ? (
          <div className="cart-empty">
            <svg viewBox="0 0 24 24" aria-hidden><path d="M6 6h15l-1.5 9h-12z" /><path d="M6 6 5 3H2" /><circle cx="9" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" /></svg>
            <p>Tap an item to start a bill</p>
          </div>
        ) : (
          <ul className="lines">
            {lines.map((i) => (
              <li key={i.id} className={problem?.ids.includes(i.id) ? "line bad" : "line"}>
                <div className="line-main">
                  <span className="line-name">{i.name}</span>
                  <span className="muted">{money(i.priceCents)} each</span>
                </div>
                <div className="stepper">
                  <button aria-label={`Remove one ${i.name}`} onClick={() => setQty(i, cart[i.id] - 1)}>−</button>
                  <span key={cart[i.id]} className="qty">{cart[i.id]}</span>
                  <button aria-label={`Add one ${i.name}`} onClick={() => setQty(i, cart[i.id] + 1)}>+</button>
                </div>
                <span className="line-total">{money(i.priceCents * cart[i.id])}</span>
              </li>
            ))}
          </ul>
        )}

        {problem && <div className="problem" role="alert">{problem.message}</div>}

        <div className="cart-foot">
          <div className="sum"><span>{units} item{units === 1 ? "" : "s"}</span><strong className="grand"><AnimatedMoney cents={total} /></strong></div>
          <button className="btn btn-primary btn-lg" disabled={!lines.length || busy} onClick={charge}>
            {busy ? "Saving…" : lines.length ? `Save bill · ${money(total)}` : "Save bill"}
          </button>
        </div>

        {done && (
          <div className="success" role="status">
            <svg viewBox="0 0 52 52" aria-hidden><circle cx="26" cy="26" r="24" /><path d="m15 27 8 8 15-17" /></svg>
            <strong>Bill #{done.id} saved</strong>
            <span>{money(done.total)} · stock updated</span>
          </div>
        )}
      </aside>
    </div>
  );
}
