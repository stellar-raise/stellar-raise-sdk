import { BPS_DENOMINATOR } from "../constants";

/**
 * Converts a human-readable decimal amount (e.g. `"12.5"`) into integer token base units.
 */
export function toTokenUnits(amount: string | number, decimals = 7): bigint {
  const raw =
    typeof amount === "number" && Number.isFinite(amount)
      ? amount.toFixed(decimals + 2).replace(/(\.\d*?[1-9])0+$|\.0+$/, "$1")
      : String(amount).trim();
  if (!/^-?\d+(\.\d+)?$/.test(raw)) {
    throw new Error(`Invalid token amount: "${amount}"`);
  }

  const negative = raw.startsWith("-");
  const unsigned = negative ? raw.slice(1) : raw;
  const [wholePart = "0", fracPart = ""] = unsigned.split(".");

  if (fracPart.length > decimals) {
    throw new Error(
      `Amount "${amount}" has ${fracPart.length} decimal places, exceeding token decimals (${decimals})`
    );
  }

  const paddedFrac = fracPart.padEnd(decimals, "0");
  const combined = BigInt(`${wholePart}${paddedFrac}`);
  return negative ? -combined : combined;
}

/**
 * Formats integer token base units into a trimmed decimal string.
 */
export function fromTokenUnits(amount: bigint, decimals = 7): string {
  const negative = amount < 0n;
  const abs = negative ? -amount : amount;
  const str = abs.toString().padStart(decimals + 1, "0");
  const splitIdx = str.length - decimals;
  const whole = str.slice(0, splitIdx);
  const frac = str.slice(splitIdx).replace(/0+$/, "");
  const formatted = frac.length > 0 ? `${whole}.${frac}` : whole;
  return negative ? `-${formatted}` : formatted;
}

export function bpsToPercent(bps: number): number {
  return (bps / BPS_DENOMINATOR) * 100;
}

export function calculateProgressBps(raised: bigint, goal: bigint): number {
  if (goal <= 0n) return 0;
  return Number((raised * BigInt(BPS_DENOMINATOR)) / goal);
}
