import express from "express";
import type { DB } from "./db";
import { addItem, createBill, InsufficientStockError, listItems, todaySummary, updateItem, ValidationError } from "./service";

export function createApp(db: DB) {
  const app = express();
  app.use(express.json());

  app.get("/api/items", (_req, res) => res.json(listItems(db)));
  app.post("/api/items", (req, res) => res.status(201).json(addItem(db, req.body)));
  app.put("/api/items/:id", (req, res) => res.json(updateItem(db, Number(req.params.id), req.body)));
  app.post("/api/bills", (req, res) => res.status(201).json(createBill(db, req.body?.lines)));
  app.get("/api/summary", (_req, res) => res.json(todaySummary(db)));

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof InsufficientStockError) return res.status(409).json({ error: err.message, shortages: err.shortages });
    if (err instanceof ValidationError) return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: "internal error" });
  });
  return app;
}
