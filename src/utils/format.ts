import { BPS_DENOMINATOR } from "../constants";

function expandNumberString(value: number): string {
  const str = String(value);
  if (!/[eE]/.test(str)) {
    return str;
  }
  const match = str.match(/^(-?)(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/);
  if (!match) return str;
  const [, sign = "", whole = "0", frac = "", expStr = "0"] = match;
  const exp = Number(expStr);
  const digits = `${whole}${frac}`;
  const decimalPos = whole.length + exp;
  if (decimalPos <= 0) {
    return `${sign}0.${"0".repeat(-decimalPos)}${digits}`;
  }
  if (decimalPos >= digits.length) {
    return `${sign}${digits}${"0".repeat(decimalPos - digits.length)}`;
  }
  return `${sign}${digits.slice(0, decimalPos)}.${digits.slice(decimalPos)}`;
}

/**
 * Converts a human-readable decimal amount (e.g. `"12.5"`) into integer token base units.
 */
export function toTokenUnits(amount: string | number, decimals = 7): bigint {
  if (!Number.isInteger(decimals) || decimals < 0) {
    throw new RangeError(`Invalid token decimals: ${decimals}`);
  }
  if (typeof amount === "number") {
    if (!Number.isFinite(amount)) {
      throw new Error(`Invalid token amount: "${amount}"`);
    }
  }
  let raw =
    typeof amount === "number"
      ? expandNumberString(amount)
      : String(amount).trim();

  // Normalize shorthand decimals like ".5" -> "0.5" or "1." -> "1"
  raw = raw.replace(/^(-?)\./, "$10.").replace(/\.$/, "");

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
  if (!Number.isInteger(decimals) || decimals < 0) {
    throw new RangeError(`Invalid token decimals: ${decimals}`);
  }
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

export interface PlatformFeeBreakdown {
  fee: bigint;
  creatorPayout: bigint;
}

/**
 * Computes the platform fee and remaining creator payout matching the
 * on-chain crowdfund contract's floor-division formula.
 */
export function calculatePlatformFee(
  amount: bigint,
  feeBps: number
): PlatformFeeBreakdown {
  if (amount < 0n) {
    throw new RangeError("Amount must be non-negative.");
  }
  if (!Number.isInteger(feeBps) || feeBps < 0 || feeBps >= BPS_DENOMINATOR) {
    throw new RangeError(
      `feeBps must be an integer between 0 and ${BPS_DENOMINATOR - 1}.`
    );
  }
  const fee = (amount * BigInt(feeBps)) / BigInt(BPS_DENOMINATOR);
  return {
    fee,
    creatorPayout: amount - fee,
  };
}
