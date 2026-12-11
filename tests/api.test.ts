import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { openDb, type DB } from "../server/db";
import { createApp } from "../server/app";

let db: DB;
let app: ReturnType<typeof createApp>;

async function addItem(name: string, priceCents: number, stock: number) {
  const res = await request(app).post("/api/items").send({ name, priceCents, stock });
  expect(res.status).toBe(201);
  return res.body as { id: number };
}
const stockOf = async (id: number) =>
  ((await request(app).get("/api/items")).body as any[]).find((i) => i.id === id).stock;

beforeEach(() => {
  db = openDb(":memory:");
  app = createApp(db);
});

describe("bills", () => {
  it("saves a bill and reduces stock", async () => {
    const pen = await addItem("Pen", 1000, 10);
    const res = await request(app).post("/api/bills").send({ lines: [{ itemId: pen.id, quantity: 3 }] });
    expect(res.status).toBe(201);
    expect(res.body.totalCents).toBe(3000);
    expect(await stockOf(pen.id)).toBe(7);
  });

  it("rejects the WHOLE bill and changes nothing when any item lacks stock", async () => {
    const pen = await addItem("Pen", 1000, 10);
    const book = await addItem("Book", 5000, 1);
    const res = await request(app)
      .post("/api/bills")
      .send({ lines: [{ itemId: pen.id, quantity: 2 }, { itemId: book.id, quantity: 2 }] });
    expect(res.status).toBe(409);
    expect(res.body.shortages[0]).toMatchObject({ itemId: book.id, requested: 2, available: 1 });
    expect(await stockOf(pen.id)).toBe(10); // untouched, even though pen alone was fine
    expect(await stockOf(book.id)).toBe(1);
    expect((db.prepare("SELECT COUNT(*) AS n FROM bills").get() as any).n).toBe(0);
    expect((db.prepare("SELECT COUNT(*) AS n FROM bill_lines").get() as any).n).toBe(0);
  });

  it("counts duplicate lines for the same item together", async () => {
    const pen = await addItem("Pen", 1000, 5);
    const res = await request(app)
      .post("/api/bills")
      .send({ lines: [{ itemId: pen.id, quantity: 3 }, { itemId: pen.id, quantity: 3 }] });
    expect(res.status).toBe(409);
    expect(await stockOf(pen.id)).toBe(5);
  });

  it("rejects empty bills and invalid quantities", async () => {
    const pen = await addItem("Pen", 1000, 5);
    expect((await request(app).post("/api/bills").send({ lines: [] })).status).toBe(400);
    expect((await request(app).post("/api/bills").send({ lines: [{ itemId: pen.id, quantity: 0 }] })).status).toBe(400);
    expect((await request(app).post("/api/bills").send({ lines: [{ itemId: pen.id, quantity: -2 }] })).status).toBe(400);
    expect(await stockOf(pen.id)).toBe(5);
  });
});

describe("items", () => {
  it("adds, edits and lists items; rejects bad input", async () => {
    const pen = await addItem("Pen", 1000, 5);
    const edit = await request(app).put(`/api/items/${pen.id}`).send({ name: "Gel Pen", priceCents: 1200, stock: 8 });
    expect(edit.status).toBe(200);
    const list = (await request(app).get("/api/items")).body;
    expect(list).toEqual([{ id: pen.id, name: "Gel Pen", priceCents: 1200, stock: 8 }]);
    expect((await request(app).post("/api/items").send({ name: "", priceCents: 1, stock: 1 })).status).toBe(400);
    expect((await request(app).post("/api/items").send({ name: "X", priceCents: -1, stock: 1 })).status).toBe(400);
  });
});

describe("summary", () => {
  it("returns today's sales and the 5 lowest-stock items", async () => {
    const ids: number[] = [];
    for (let i = 1; i <= 7; i++) ids.push((await addItem(`Item${i}`, 100, i * 10)).id);
    await request(app).post("/api/bills").send({ lines: [{ itemId: ids[0], quantity: 2 }, { itemId: ids[1], quantity: 1 }] });
    // an old bill that must not count towards today
    db.prepare("INSERT INTO bills (total_cents, created_at) VALUES (99999, datetime('now', '-3 days'))").run();

    const s = (await request(app).get("/api/summary")).body;
    expect(s.totalSalesCents).toBe(300);
    expect(s.lowStock).toHaveLength(5);
    expect(s.lowStock.map((i: any) => i.name)).toEqual(["Item1", "Item2", "Item3", "Item4", "Item5"]);
    expect(s.lowStock[0].stock).toBe(8);
  });
});
