import React from "react";
import type { Summary } from "./api";
import { money } from "./money";
import { AnimatedMoney } from "./ui";

const timeOf = (utc: string) =>
  new Date(utc.replace(" ", "T") + "Z").toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

export function Today({ summary, goInventory }: { summary: Summary | null; goInventory: () => void }) {
  if (!summary) return <p className="muted">Loading…</p>;
  const maxStock = Math.max(20, ...summary.lowStock.map((i) => i.stock));
  const avg = summary.billCount ? Math.round(summary.totalSalesCents / summary.billCount) : 0;

  return (
    <div className="today">
      <section className="stat-row">
        <div className="stat hero">
          <span className="stat-label">Sales today</span>
          <strong className="stat-big"><AnimatedMoney cents={summary.totalSalesCents} /></strong>
          <span className="muted">{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Bills</span>
          <strong className="stat-mid">{summary.billCount}</strong>
        </div>
        <div className="stat">
          <span className="stat-label">Average bill</span>
          <strong className="stat-mid">{money(avg)}</strong>
        </div>
      </section>

      <div className="two">
        <section className="panel">
          <div className="panel-head">
            <h2>Lowest stock</h2>
            <button className="link" onClick={goInventory}>Restock →</button>
          </div>
          {summary.lowStock.length === 0 ? (
            <p className="muted">No items yet.</p>
          ) : (
            <ul className="bars">
              {summary.lowStock.map((i, idx) => (
                <li key={i.id} style={{ ["--i" as any]: idx }}>
                  <div className="bar-top">
                    <span>{i.name}</span>
                    <b className={i.stock <= 5 ? "low" : ""}>{i.stock}</b>
                  </div>
                  <div className="track"><div className={`fill ${i.stock <= 5 ? "fill-low" : ""}`} style={{ width: `${Math.max(3, (i.stock / maxStock) * 100)}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="panel-head"><h2>Recent bills</h2></div>
          {summary.recentBills.length === 0 ? (
            <p className="muted">No bills yet today. Make a sale at the counter.</p>
          ) : (
            <ul className="recent">
              {summary.recentBills.map((b, idx) => (
                <li key={b.id} style={{ ["--i" as any]: idx }}>
                  <div>
                    <b>Bill #{b.id}</b> <span className="muted">· {timeOf(b.createdAt)}</span>
                    <div className="muted small">{b.lines.map((l) => `${l.name} ×${l.quantity}`).join(", ")}</div>
                  </div>
                  <b>{money(b.totalCents)}</b>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
