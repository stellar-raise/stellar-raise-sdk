import { Keypair, xdr } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import {
  decodeScVal,
  fromUnitEnumNative,
  nullToUndefined,
  toAddressScVal,
  toBoolScVal,
  toBytesScVal,
  toI128ScVal,
  toMilestoneInputVecScVal,
  toOptionScVal,
  toPlatformConfigScVal,
  toStringScVal,
  toSymbolScVal,
  toU32ScVal,
  toU64ScVal,
  toUnitEnumScVal,
} from "../src/utils/scval";

describe("scval utilities", () => {
  it("encodes and decodes primitive values", () => {
    const pubkey = Keypair.random().publicKey();
    expect(decodeScVal<string>(toAddressScVal(pubkey))).toBe(pubkey);
    expect(decodeScVal<bigint>(toI128ScVal("123456789"))).toBe(123456789n);
    expect(decodeScVal<number>(toU32ScVal(42))).toBe(42);
    expect(decodeScVal<bigint>(toU64ScVal(1_700_000_000))).toBe(1_700_000_000n);
    expect(decodeScVal<string>(toStringScVal("hello"))).toBe("hello");
    expect(decodeScVal<string>(toSymbolScVal("US"))).toBe("US");
    expect(decodeScVal<boolean>(toBoolScVal(true))).toBe(true);
  });

  it("encodes bytes, options, PlatformConfig, and MilestoneInput[]", () => {
    const hashHex = "ab".repeat(32);
    const bytesVal = decodeScVal<Buffer>(toBytesScVal(hashHex));
    expect(Buffer.from(bytesVal).toString("hex")).toBe(hashHex);

    expect(toOptionScVal(undefined, toU32ScVal).switch()).toBe(
      xdr.ScValType.scvVoid()
    );
    expect(decodeScVal<number>(toOptionScVal(7, toU32ScVal))).toBe(7);

    const addr = Keypair.random().publicKey();
    const platform = decodeScVal<{ address: string; fee_bps: number }>(
      toPlatformConfigScVal({ address: addr, fee_bps: 250 })
    );
    expect(platform).toEqual({ address: addr, fee_bps: 250 });

    const milestones = decodeScVal<Array<{ amount: bigint; description: string }>>(
      toMilestoneInputVecScVal([
        { description: "MVP", amount: 500n },
        { description: "Mainnet", amount: 500n },
      ])
    );
    expect(milestones).toEqual([
      { description: "MVP", amount: 500n },
      { description: "Mainnet", amount: 500n },
    ]);
  });

  it("handles 0x-prefixed hex, Uint8Array, invalid hex, unit enums, and nullToUndefined", () => {
    const prefixed = decodeScVal<Buffer>(toBytesScVal("0x" + "cd".repeat(32)));
    expect(Buffer.from(prefixed).toString("hex")).toBe("cd".repeat(32));

    const raw = new Uint8Array([1, 2, 3, 4]);
    const fromBytes = decodeScVal<Buffer>(toBytesScVal(raw));
    expect(Array.from(fromBytes)).toEqual([1, 2, 3, 4]);

    expect(() => toBytesScVal("not-hex")).toThrow(/Invalid hex/);
    expect(() => toBytesScVal("abc")).toThrow(/Invalid hex/);
    expect(() => toBytesScVal("")).toThrow(/Invalid hex/);

    const enumScVal = toUnitEnumScVal("Active");
    expect(decodeScVal<unknown>(enumScVal)).toEqual(["Active"]);
    expect(fromUnitEnumNative(decodeScVal(enumScVal))).toBe("Active");
    expect(fromUnitEnumNative("Successful")).toBe("Successful");

    expect(toOptionScVal(null, toU32ScVal).switch()).toBe(
      xdr.ScValType.scvVoid()
    );
    expect(nullToUndefined(null)).toBeUndefined();
    expect(nullToUndefined(undefined)).toBeUndefined();
    expect(nullToUndefined(0)).toBe(0);
  });

  it("validates integer and range bounds on numeric ScVal encoders", () => {
    expect(() => toU32ScVal(-1)).toThrow(RangeError);
    expect(() => toU32ScVal(1.5)).toThrow(RangeError);
    expect(() => toU32ScVal(0x1_0000_0000)).toThrow(RangeError);
    expect(() => toU64ScVal(-1)).toThrow(RangeError);
    expect(() => toU64ScVal(1.5)).toThrow(RangeError);
    expect(() => toI128ScVal(1.5)).toThrow(RangeError);
    expect(() => toI128ScVal("10.5")).toThrow(RangeError);
  });
});
