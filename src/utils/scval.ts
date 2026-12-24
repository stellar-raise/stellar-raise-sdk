import { Address, nativeToScVal, scValToNative, xdr } from "@stellar/stellar-sdk";
import type { MilestoneInput, PlatformConfig } from "../types";

export function toAddressScVal(address: string): xdr.ScVal {
  return Address.fromString(address).toScVal();
}

export function toI128ScVal(value: bigint | number | string): xdr.ScVal {
  if (typeof value === "number" && !Number.isInteger(value)) {
    throw new RangeError(`Invalid i128 value (must be an integer): ${value}`);
  }
  try {
    return nativeToScVal(BigInt(value), { type: "i128" });
  } catch {
    throw new RangeError(`Invalid i128 value: "${String(value)}"`);
  }
}

export function toU32ScVal(value: number): xdr.ScVal {
  if (!Number.isInteger(value) || value < 0 || value > 0xffff_ffff) {
    throw new RangeError(`Invalid u32 value (must be 0..4294967295): ${value}`);
  }
  return nativeToScVal(value, { type: "u32" });
}

export function toU64ScVal(value: bigint | number): xdr.ScVal {
  if (typeof value === "number" && !Number.isInteger(value)) {
    throw new RangeError(`Invalid u64 value (must be an integer): ${value}`);
  }
  const big = BigInt(value);
  if (big < 0n || big > 0xffff_ffff_ffff_ffffn) {
    throw new RangeError(`Invalid u64 value (must be 0..2^64-1): ${value}`);
  }
  return nativeToScVal(big, { type: "u64" });
}

export function toStringScVal(value: string): xdr.ScVal {
  return nativeToScVal(value, { type: "string" });
}

export function toSymbolScVal(value: string): xdr.ScVal {
  return nativeToScVal(value, { type: "symbol" });
}

export function toBoolScVal(value: boolean): xdr.ScVal {
  return xdr.ScVal.scvBool(value);
}

function hexToBytes(hex: string): Uint8Array {
  const normalized = hex.startsWith("0x") || hex.startsWith("0X") ? hex.slice(2) : hex;
  if (normalized.length === 0 || normalized.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(normalized)) {
    throw new Error(`Invalid hex string for bytes ScVal: "${hex}"`);
  }
  const bytes = new Uint8Array(normalized.length / 2);
  for (let i = 0; i < normalized.length; i += 2) {
    bytes[i / 2] = parseInt(normalized.slice(i, i + 2), 16);
  }
  return bytes;
}

export function toBytesScVal(hexOrBytes: string | Uint8Array): xdr.ScVal {
  const bytes = typeof hexOrBytes === "string" ? hexToBytes(hexOrBytes) : hexOrBytes;
  return xdr.ScVal.scvBytes(bytes as unknown as Buffer);
}

export function toUnitEnumScVal(variant: string): xdr.ScVal {
  return xdr.ScVal.scvVec([toSymbolScVal(variant)]);
}

export function fromUnitEnumNative<T extends string>(value: unknown): T {
  if (Array.isArray(value) && value.length === 1 && typeof value[0] === "string") {
    return value[0] as T;
  }
  if (typeof value === "string") {
    return value as T;
  }
  throw new Error(`Unexpected unit enum ScVal native value: ${String(value)}`);
}

export function nullToUndefined<T>(value: T | null | undefined): T | undefined {
  return value === null || value === undefined ? undefined : value;
}

export function toOptionScVal<T>(
  value: T | undefined | null,
  encoder: (v: T) => xdr.ScVal
): xdr.ScVal {
  if (value === undefined || value === null) {
    return xdr.ScVal.scvVoid();
  }
  return encoder(value);
}

export function toPlatformConfigScVal(config: PlatformConfig): xdr.ScVal {
  return xdr.ScVal.scvMap([
    new xdr.ScMapEntry({
      key: toSymbolScVal("address"),
      val: toAddressScVal(config.address),
    }),
    new xdr.ScMapEntry({
      key: toSymbolScVal("fee_bps"),
      val: toU32ScVal(config.fee_bps),
    }),
  ]);
}

export function toMilestoneInputVecScVal(items: MilestoneInput[]): xdr.ScVal {
  return xdr.ScVal.scvVec(
    items.map((item) =>
      xdr.ScVal.scvMap([
        new xdr.ScMapEntry({
          key: toSymbolScVal("amount"),
          val: toI128ScVal(item.amount),
        }),
        new xdr.ScMapEntry({
          key: toSymbolScVal("description"),
          val: toStringScVal(item.description),
        }),
      ])
    )
  );
}

export function decodeScVal<T>(val: xdr.ScVal): T {
  return scValToNative(val) as T;
}
