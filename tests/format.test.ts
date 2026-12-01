import { describe, expect, it } from "vitest";
import {
  bpsToPercent,
  calculateProgressBps,
  fromTokenUnits,
  toTokenUnits,
} from "../src/utils/format";

describe("format utilities", () => {
  it("converts human-readable amounts to token units", () => {
    expect(toTokenUnits("1")).toBe(10_000_000n);
    expect(toTokenUnits("12.5")).toBe(125_000_000n);
    expect(toTokenUnits(0.0000001)).toBe(1n);
    expect(toTokenUnits("100", 6)).toBe(100_000_000n);
  });

  it("rejects invalid amounts or excessive precision", () => {
    expect(() => toTokenUnits("abc")).toThrow();
    expect(() => toTokenUnits("1.12345678", 7)).toThrow();
  });

  it("formats token units back to trimmed decimal strings", () => {
    expect(fromTokenUnits(10_000_000n)).toBe("1");
    expect(fromTokenUnits(125_000_000n)).toBe("12.5");
    expect(fromTokenUnits(1n)).toBe("0.0000001");
    expect(fromTokenUnits(0n)).toBe("0");
    expect(fromTokenUnits(-50_000_000n)).toBe("-5");
  });

  it("converts basis points and calculates progress bps", () => {
    expect(bpsToPercent(250)).toBe(2.5);
    expect(bpsToPercent(10_000)).toBe(100);
    expect(calculateProgressBps(500n, 1000n)).toBe(5000);
    expect(calculateProgressBps(100n, 0n)).toBe(0);
  });
});
