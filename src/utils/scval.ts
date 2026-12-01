import { Address, nativeToScVal, scValToNative, xdr } from "@stellar/stellar-sdk";
import type { MilestoneInput, PlatformConfig } from "../types";

export function toAddressScVal(address: string): xdr.ScVal {
  return Address.fromString(address).toScVal();
}

export function toI128ScVal(value: bigint | number | string): xdr.ScVal {
  return nativeToScVal(BigInt(value), { type: "i128" });
}

export function toU32ScVal(value: number): xdr.ScVal {
  return nativeToScVal(value, { type: "u32" });
}

export function toU64ScVal(value: bigint | number): xdr.ScVal {
  return nativeToScVal(BigInt(value), { type: "u64" });
}

export function toStringScVal(value: string): xdr.ScVal {
  return nativeToScVal(value, { type: "string" });
}

export function toSymbolScVal(value: string): xdr.ScVal {
  return nativeToScVal(value, { type: "symbol" });
}

export function toBoolScVal(value: boolean): xdr.ScVal {
  return nativeToScVal(value, { type: "bool" });
}

export function toBytesScVal(hexOrBytes: string | Uint8Array): xdr.ScVal {
  const bytes =
    typeof hexOrBytes === "string"
      ? Uint8Array.from(Buffer.from(hexOrBytes.replace(/^0x/, ""), "hex"))
      : hexOrBytes;
  return xdr.ScVal.scvBytes(Buffer.from(bytes));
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
