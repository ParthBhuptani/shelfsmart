# ShelfSmart

A tiny billing & stock app for one shop: manage items, create bills that reduce stock, and see today's sales and the 5 lowest-stock items.

**Stack:** React + TypeScript (Vite) · Node.js + Express · SQLite (better-sqlite3) · Vitest + Supertest

## Run it (3 commands)

```bash
git clone https://github.com/ParthBhuptani/shelfsmart.git && cd shelfsmart
npm install
npm start          # builds the UI and serves everything on http://localhost:3001
```

Other commands:

```bash
npm run dev        # hot-reload dev mode (UI on :5173, API on :3001)
npm test           # run the automated tests
```

Requires Node 20+. The database file `shelfsmart.db` is created automatically on first run.

## What's in the app

- **Counter**: tap items to build a bill, adjust quantities, press `/` to search. The cart caps quantities at available stock, and the server re-checks everything when the bill is saved.
- **Inventory**: add and edit items in a side drawer. Prices are typed as normal amounts (`49`, `49.50`, `₹1,299`) and stored as integer paise.
- **Today**: total sales, bill count, average bill, the 5 lowest-stock items, and recent bills.
- Light/dark mode follows your system, and animations respect `prefers-reduced-motion`.

## The stock rule

`POST /api/bills` runs inside a single SQLite transaction (`server/service.ts`, `createBill`):

1. Lines for the same item are merged, so two lines can't each pass the stock check separately.
2. Every line is checked against current stock. If **any** line is short, an error is thrown and the transaction rolls back: no bill is saved and no stock changes. The API returns `409` with the list of shortages.
3. The stock update itself is guarded with `WHERE stock >= ?` as a second line of defence.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/items` | List items |
| POST | `/api/items` | Add item `{name, priceCents, stock}` |
| PUT | `/api/items/:id` | Edit item |
| POST | `/api/bills` | Create bill `{lines: [{itemId, quantity}]}` |
| GET | `/api/summary` | Today's total sales + 5 lowest-stock items |

Prices are stored as integer paise/cents to avoid floating-point errors.

## Tests

`tests/money.test.ts` covers price/stock parsing (the typed-input path). `tests/api.test.ts` covers: a successful bill reducing stock, the **not-enough-stock case** (whole bill rejected, nothing changed, including other valid lines), duplicate lines for one item, invalid input, item add/edit/list, and the summary (including ignoring bills from other days).

## AI usage

See [AI_LOG.md](./AI_LOG.md).

## Known limitations

- No authentication (single-shop, local use).
- "Today" uses the server's local time zone.
- Bills can't be edited or cancelled once saved.
