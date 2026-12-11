export interface Item {
  id: number;
  name: string;
  priceCents: number;
  stock: number;
}
export interface RecentBill {
  id: number;
  totalCents: number;
  createdAt: string;
  lines: { name: string; quantity: number }[];
}
export interface Summary {
  totalSalesCents: number;
  billCount: number;
  lowStock: Item[];
  recentBills: RecentBill[];
}
export interface Shortage {
  itemId: number;
  name: string;
  requested: number;
  available: number;
}

export class ApiError extends Error {
  constructor(message: string, public status: number, public shortages: Shortage[] = []) {
    super(message);
  }
}

export async function api<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Can't reach the server. Is it running?", 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? "Something went wrong", res.status, data.shortages ?? []);
  return data as T;
}

export const SAMPLE_ITEMS = [
  { name: "Parle-G Biscuits", priceCents: 1000, stock: 40 },
  { name: "Amul Butter 100g", priceCents: 5800, stock: 18 },
  { name: "Tata Salt 1kg", priceCents: 2800, stock: 25 },
  { name: "Maggi Noodles", priceCents: 1400, stock: 60 },
  { name: "Aashirvaad Atta 5kg", priceCents: 26500, stock: 8 },
  { name: "Bisleri Water 1L", priceCents: 2000, stock: 30 },
  { name: "Classmate Notebook", priceCents: 6000, stock: 12 },
  { name: "Dettol Soap", priceCents: 4500, stock: 4 },
];
