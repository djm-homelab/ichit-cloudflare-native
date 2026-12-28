import { describe, expect, it } from "vitest";
import { formatMoney, parseMoneyToCents, positiveInteger } from "../src/lib/money";

describe("money input", () => {
  it.each([
    ["0", 0],
    ["0.5", 50],
    ["12.34", 1234],
    ["999999999999.99", 99_999_999_999_999],
  ])("converts %s to integer cents", (input, expected) => {
    expect(parseMoneyToCents(input)).toBe(expected);
  });

  it.each(["", "-1.00", "+1.00", "1.234", "1,000.00", "01.00", "1e2", "abc"])(
    "rejects invalid monetary input %s",
    (input) => {
      expect(parseMoneyToCents(input)).toBeNull();
    },
  );

  it("formats positive and negative balances without losing cents", () => {
    expect(formatMoney(1250)).toBe("$12.50");
    expect(formatMoney(-75)).toBe("-$0.75");
  });
});

describe("positive integer input", () => {
  it.each(["1", "250"])("accepts %s", (input) => {
    expect(positiveInteger(input)).toBe(Number(input));
  });

  it.each(["0", "-1", "1.0", "1e2", ""])("rejects %s", (input) => {
    expect(positiveInteger(input)).toBeNull();
  });
});
