import React, { useEffect, useMemo, useState } from "react";
import { api, ApiError, type Item } from "./api";
import { centsToInput, money, parseMoney, parseStock } from "./money";
import { EmptyState, StockChip, type Notify } from "./ui";

interface Props {
  items: Item[];
  onChanged: () => void;
  notify: Notify;
  onLoadSamples: () => void;
}

export function Inventory({ items, onChanged, notify, onLoadSamples }: Props) {
  const [q, setQ] = useState("");
  const [drawer, setDrawer] = useState<{ item: Item | null } | null>(null);
  const shown = useMemo(() => items.filter((i) => i.name.toLowerCase().includes(q.trim().toLowerCase())), [items, q]);

  return (
    <div className="inventory">
      <div className="toolbar">
        <div className="searchbar">
          <svg viewBox="0 0 24 24" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search inventory…" aria-label="Search inventory" />
        </div>
        <button className="btn btn-primary" onClick={() => setDrawer({ item: null })}>+ Add item</button>
      </div>

      {items.length === 0 ? (
        <EmptyState title="No items yet" hint="Add what you sell: a name, a price and how many you have.">
          <button className="btn btn-primary" onClick={() => setDrawer({ item: null })}>Add your first item</button>
          <button className="btn btn-ghost" onClick={onLoadSamples}>Load sample items</button>
        </EmptyState>
      ) : (
        <div className="table">
          <div className="tr th"><span>Item</span><span>Price</span><span>Stock</span><span /></div>
          {shown.map((i, idx) => (
            <div className="tr" key={i.id} style={{ ["--i" as any]: Math.min(idx, 14) }}>
              <span className="cell-name">{i.name}</span>
              <span className="mono">{money(i.priceCents)}</span>
              <span><StockChip stock={i.stock} /></span>
              <span className="right"><button className="btn btn-ghost btn-sm" onClick={() => setDrawer({ item: i })}>Edit</button></span>
            </div>
          ))}
          {shown.length === 0 && <p className="muted nores">No items match “{q}”.</p>}
        </div>
      )}

      {drawer && (
        <ItemDrawer
          item={drawer.item}
          onClose={() => setDrawer(null)}
          onSaved={(msg) => { setDrawer(null); notify("ok", msg); onChanged(); }}
        />
      )}
    </div>
  );
}

function ItemDrawer({ item, onClose, onSaved }: { item: Item | null; onClose: () => void; onSaved: (msg: string) => void }) {
  const [name, setName] = useState(item?.name ?? "");
  const [price, setPrice] = useState(item ? centsToInput(item.priceCents) : "");
  const [stock, setStock] = useState(item ? String(item.stock) : "");
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState(false);

  const cents = parseMoney(price);
  const qty = parseStock(stock);
  const errors = {
    name: name.trim() ? "" : "Enter a name",
    price: cents === null ? "Enter a price like 49 or 49.50" : "",
    stock: qty === null ? "Enter a whole number, 0 or more" : "",
  };
  const valid = !errors.name && !errors.price && !errors.stock;

  const close = () => { setClosing(true); setTimeout(onClose, 180); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setServerError("");
    if (!valid) return;
    setBusy(true);
    try {
      const body = { name: name.trim(), priceCents: cents, stock: qty };
      if (item) await api(`/api/items/${item.id}`, "PUT", body);
      else await api("/api/items", "POST", body);
      onSaved(item ? `Saved changes to ${name.trim()}` : `Added ${name.trim()}`);
    } catch (err) { setServerError((err as ApiError).message); }
    finally { setBusy(false); }
  };

  const nudge = (d: number) => setStock(String(Math.max(0, (qty ?? 0) + d)));

  return (
    <div className={`overlay ${closing ? "closing" : ""}`} onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <form className="drawer" onSubmit={submit} noValidate>
        <div className="drawer-head">
          <h2>{item ? "Edit item" : "Add item"}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={close}>✕</button>
        </div>

        <label className="field">
          <span>Item name</span>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Parle-G Biscuits" />
          {touched && errors.name && <em>{errors.name}</em>}
        </label>

        <label className="field">
          <span>Price</span>
          <div className="prefixed">
            <b>₹</b>
            <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0.00" autoComplete="off" />
          </div>
          {(touched || price) && errors.price && <em>{errors.price}</em>}
        </label>

        <label className="field">
          <span>Stock quantity</span>
          <div className="stock-input">
            <button type="button" onClick={() => nudge(-1)} aria-label="Decrease stock">−</button>
            <input inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value)} placeholder="0" autoComplete="off" />
            <button type="button" onClick={() => nudge(1)} aria-label="Increase stock">+</button>
          </div>
          {(touched || stock) && errors.stock && <em>{errors.stock}</em>}
        </label>

        {serverError && <div className="problem">{serverError}</div>}

        <div className="drawer-foot">
          <button type="button" className="btn btn-ghost" onClick={close}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : item ? "Save changes" : "Add item"}</button>
        </div>
      </form>
    </div>
  );
}
