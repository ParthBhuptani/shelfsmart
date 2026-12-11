import type { DB } from "./db";

export class ValidationError extends Error {}
export class InsufficientStockError extends Error {
  constructor(public shortages: { itemId: number; name: string; requested: number; available: number }[]) {
    super("Not enough stock for one or more items");
  }
}

export interface Item {
  id: number;
  name: string;
  priceCents: number;
  stock: number;
}

const toItem = (r: any): Item => ({ id: r.id, name: r.name, priceCents: r.price_cents, stock: r.stock });

function validateItemInput(i: { name?: unknown; priceCents?: unknown; stock?: unknown }) {
  if (typeof i.name !== "string" || !i.name.trim()) throw new ValidationError("name is required");
  if (!Number.isInteger(i.priceCents) || (i.priceCents as number) < 0)
    throw new ValidationError("priceCents must be a non-negative integer");
  if (!Number.isInteger(i.stock) || (i.stock as number) < 0)
    throw new ValidationError("stock must be a non-negative integer");
  return { name: i.name.trim(), priceCents: i.priceCents as number, stock: i.stock as number };
}

export function listItems(db: DB): Item[] {
  return db.prepare("SELECT * FROM items ORDER BY name").all().map(toItem);
}

export function addItem(db: DB, input: unknown): Item {
  const v = validateItemInput(input as any);
  try {
    const r = db.prepare("INSERT INTO items (name, price_cents, stock) VALUES (?, ?, ?)").run(v.name, v.priceCents, v.stock);
    return { id: Number(r.lastInsertRowid), ...v };
  } catch (e: any) {
    if (String(e.code).startsWith("SQLITE_CONSTRAINT")) throw new ValidationError("an item with that name already exists");
    throw e;
  }
}

export function updateItem(db: DB, id: number, input: unknown): Item {
  const v = validateItemInput(input as any);
  try {
    const r = db.prepare("UPDATE items SET name = ?, price_cents = ?, stock = ? WHERE id = ?").run(v.name, v.priceCents, v.stock, id);
    if (r.changes === 0) throw new ValidationError("item not found");
  } catch (e: any) {
    if (String(e.code).startsWith("SQLITE_CONSTRAINT")) throw new ValidationError("an item with that name already exists");
    throw e;
  }
  return { id, ...v };
}

export interface BillLineInput {
  itemId: number;
  quantity: number;
}

/**
 * Creates a bill atomically. Everything runs inside one SQLite transaction:
 * if any line lacks stock, we throw and the transaction rolls back, so no
 * stock is changed and no bill is saved. Duplicate itemIds are merged first so
 * two lines for the same item can't each pass the check individually.
 */
export function createBill(db: DB, lines: unknown) {
  if (!Array.isArray(lines) || lines.length === 0) throw new ValidationError("a bill needs at least one line");
  const merged = new Map<number, number>();
  for (const l of lines as BillLineInput[]) {
    if (!Number.isInteger(l?.itemId) || !Number.isInteger(l?.quantity) || l.quantity <= 0)
      throw new ValidationError("each line needs an integer itemId and a positive integer quantity");
    merged.set(l.itemId, (merged.get(l.itemId) ?? 0) + l.quantity);
  }

  const run = db.transaction(() => {
    const getItem = db.prepare("SELECT * FROM items WHERE id = ?");
    const shortages: InsufficientStockError["shortages"] = [];
    const resolved: { item: any; quantity: number }[] = [];

    for (const [itemId, quantity] of merged) {
      const item = getItem.get(itemId) as any;
      if (!item) throw new ValidationError(`item ${itemId} not found`);
      if (item.stock < quantity) shortages.push({ itemId, name: item.name, requested: quantity, available: item.stock });
      resolved.push({ item, quantity });
    }
    if (shortages.length) throw new InsufficientStockError(shortages);

    const total = resolved.reduce((s, r) => s + r.item.price_cents * r.quantity, 0);
    const billId = Number(db.prepare("INSERT INTO bills (total_cents) VALUES (?)").run(total).lastInsertRowid);
    const addLine = db.prepare("INSERT INTO bill_lines (bill_id, item_id, quantity, unit_price_cents) VALUES (?, ?, ?, ?)");
    // The WHERE stock >= ? guard is a second line of defence against overselling.
    const decrement = db.prepare("UPDATE items SET stock = stock - ? WHERE id = ? AND stock >= ?");
    for (const { item, quantity } of resolved) {
      addLine.run(billId, item.id, quantity, item.price_cents);
      if (decrement.run(quantity, item.id, quantity).changes !== 1) throw new InsufficientStockError([]);
    }
    return { id: billId, totalCents: total };
  });

  return run.immediate();
}

export function todaySummary(db: DB) {
  const row = db
    .prepare(
      "SELECT COALESCE(SUM(total_cents), 0) AS total, COUNT(*) AS n FROM bills WHERE date(created_at, 'localtime') = date('now', 'localtime')"
    )
    .get() as any;
  const lowStock = db.prepare("SELECT * FROM items ORDER BY stock ASC, name ASC LIMIT 5").all().map(toItem);

  const recent = db
    .prepare(
      "SELECT id, total_cents, created_at FROM bills WHERE date(created_at, 'localtime') = date('now', 'localtime') ORDER BY id DESC LIMIT 6"
    )
    .all() as any[];
  const linesOf = db.prepare(
    "SELECT i.name AS name, l.quantity AS quantity FROM bill_lines l JOIN items i ON i.id = l.item_id WHERE l.bill_id = ?"
  );
  const recentBills = recent.map((b) => ({
    id: b.id as number,
    totalCents: b.total_cents as number,
    createdAt: b.created_at as string, // UTC, "YYYY-MM-DD HH:MM:SS"
    lines: linesOf.all(b.id) as { name: string; quantity: number }[],
  }));

  return { totalSalesCents: row.total as number, billCount: row.n as number, lowStock, recentBills };
}
