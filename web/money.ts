/** Parse what a shopkeeper types into whole paise/cents. Returns null if it isn't a valid amount. */
export function parseMoney(input: string): number | null {
  const s = input.replace(/[₹,\s]/g, "");
  if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(s)) return null;
  const [whole = "0", frac = ""] = s.split(".");
  return parseInt(whole || "0", 10) * 100 + parseInt((frac + "00").slice(0, 2), 10);
}

export function parseStock(input: string): number | null {
  const s = input.trim();
  return /^\d+$/.test(s) ? parseInt(s, 10) : null;
}

export const money = (cents: number) =>
  "₹" + (cents / 100).toLocaleString("en-IN", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 });

export const centsToInput = (cents: number) => (cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100));
