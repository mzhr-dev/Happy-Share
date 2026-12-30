import { expect, it } from "vitest";
import { dateFormat } from "./dates";
import { formatMoney } from "./money";

it("money looks exactly as toLocaleString writes it", () => {
  const old = (minor: number) => (minor / 100).toLocaleString("en-US", { minimumFractionDigits: minor % 100 ? 2 : 0, maximumFractionDigits: 2 });
  for (const n of [0, 1, 9, 10, 99, 100, 105, 99999, 100000, 100001, 12345678, 123456789, 100000000000]) expect(formatMoney(n)).toBe(`$${old(n)}`);
  let x = 7;
  for (let i = 0; i < 20000; i++) {
    x = (x * 48271) % 2147483647;
    if (formatMoney(x) !== `$${old(x)}`) throw new Error(`${x}`);
  }
  expect(formatMoney(-123456, "PKR")).toBe("−Rs 1,234.56");
});

it("dates look exactly as toLocaleDateString writes them", () => {
  const o = { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" } as const;
  const f = dateFormat("en-GB", o);
  for (let i = 0; i < 800; i++) {
    const d = new Date(Date.UTC(2025, 0, 1 + i, i % 24));
    expect(f(d)).toBe(d.toLocaleDateString("en-GB", o));
  }
  expect(f("nonsense")).toBe("Invalid Date");
});
