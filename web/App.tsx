import React, { useCallback, useEffect, useRef, useState } from "react";
import { api, SAMPLE_ITEMS, type Item, type Summary } from "./api";
import { Counter } from "./Counter";
import { Inventory } from "./Inventory";
import { Today } from "./Today";
import { Toasts, type Notify } from "./ui";

type View = "counter" | "inventory" | "today";
const TABS: { id: View; label: string; icon: string }[] = [
  { id: "counter", label: "Counter", icon: "M5 7h14l-1.2 11H6.2zM9 7a3 3 0 0 1 6 0" },
  { id: "inventory", label: "Inventory", icon: "M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8" },
  { id: "today", label: "Today", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
];

const fromHash = (): View => (["counter", "inventory", "today"].includes(location.hash.slice(1)) ? (location.hash.slice(1) as View) : "counter");

export function App() {
  const [view, setView] = useState<View>(fromHash());
  const [items, setItems] = useState<Item[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [toasts, setToasts] = useState<{ id: number; kind: string; text: string }[]>([]);
  const [offline, setOffline] = useState(false);
  const nextId = useRef(1);

  const notify: Notify = useCallback((kind, text) => {
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-3), { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [i, s] = await Promise.all([api<Item[]>("/api/items"), api<Summary>("/api/summary")]);
      setItems(i); setSummary(s); setOffline(false);
    } catch { setOffline(true); }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    const on = () => setView(fromHash());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  const go = (v: View) => { location.hash = v; setView(v); };

  const loadSamples = async () => {
    try {
      for (const s of SAMPLE_ITEMS) await api("/api/items", "POST", s).catch(() => {});
      await refresh();
      notify("ok", "Sample items added");
    } catch { notify("error", "Couldn't add sample items"); }
  };

  const low = items.filter((i) => i.stock <= 5).length;

  return (
    <div className="shell">
      <nav className="nav">
        <div className="brand">
          <span className="logo" aria-hidden>
            <svg viewBox="0 0 24 24"><path d="M4 9h16M6 9v10h12V9M3 9l2-5h14l2 5" /></svg>
          </span>
          <span className="brand-name">ShelfSmart</span>
        </div>
        <div className="tabs">
          {TABS.map((t) => (
            <button key={t.id} className={`tab ${view === t.id ? "active" : ""}`} onClick={() => go(t.id)} aria-current={view === t.id}>
              <svg viewBox="0 0 24 24" aria-hidden><path d={t.icon} /></svg>
              <span>{t.label}</span>
              {t.id === "inventory" && low > 0 && <i className="dot" title={`${low} low on stock`}>{low}</i>}
            </button>
          ))}
        </div>
        <div className="nav-foot">Billing &amp; stock<br />for one shop</div>
      </nav>

      <main className="main">
        {offline && <div className="banner">Can't reach the server. Start it with <code>npm start</code>.</div>}
        <header className="page-head" key={view + "h"}>
          <h1>{view === "counter" ? "Counter" : view === "inventory" ? "Inventory" : "Today"}</h1>
          <p>{view === "counter" ? "Tap items to build a bill. Stock is checked before anything is saved." : view === "inventory" ? "Everything you sell, with price and stock." : "How the shop is doing right now."}</p>
        </header>
        <div className="view" key={view}>
          {view === "counter" && <Counter items={items} onSaved={refresh} notify={notify} onLoadSamples={loadSamples} goInventory={() => go("inventory")} />}
          {view === "inventory" && <Inventory items={items} onChanged={refresh} notify={notify} onLoadSamples={loadSamples} />}
          {view === "today" && <Today summary={summary} goInventory={() => go("inventory")} />}
        </div>
      </main>
      <Toasts toasts={toasts} />
    </div>
  );
}
