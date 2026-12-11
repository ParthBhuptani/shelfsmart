import { describe, expect, it } from "vitest";
import { centsToInput, parseMoney, parseStock } from "../web/money";

describe("parseMoney (price entry)", () => {
  it("accepts normal prices", () => {
    expect(parseMoney("10")).toBe(1000);
    expect(parseMoney("10.5")).toBe(1050);
    expect(parseMoney("10.50")).toBe(1050);
    expect(parseMoney("0.99")).toBe(99);
    expect(parseMoney(".5")).toBe(50);
    expect(parseMoney("12.")).toBe(1200); // user is mid-typing
  });
  it("tolerates currency symbols, commas and spaces", () => {
    expect(parseMoney("₹1,299.00")).toBe(129900);
    expect(parseMoney(" 45 ")).toBe(4500);
  });
  it("avoids floating point errors", () => {
    expect(parseMoney("19.99")).toBe(1999);
    expect(parseMoney("1.1")).toBe(110);
  });
  it("rejects invalid input", () => {
    for (const bad of ["", "abc", "-5", "1.234", "1.2.3", "."]) expect(parseMoney(bad)).toBeNull();
  });
  it("round-trips for the edit form", () => {
    expect(parseMoney(centsToInput(1999))).toBe(1999);
    expect(centsToInput(1000)).toBe("10");
  });
});

describe("parseStock", () => {
  it("accepts whole numbers only", () => {
    expect(parseStock("12")).toBe(12);
    expect(parseStock("0")).toBe(0);
    for (const bad of ["", "1.5", "-1", "x"]) expect(parseStock(bad)).toBeNull();
  });
});
