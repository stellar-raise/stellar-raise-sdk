import { Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { MAX_MILESTONES, MAX_STRING_LEN } from "../src/constants";
import { ValidationError } from "../src/errors";
import {
  isValidAccountAddress,
  isValidContractId,
  isValidStellarAddress,
  isValidWasmHash,
  validateCreateCampaignParams,
  validateInitializeParams,
  validateMilestoneSchedule,
  validateUpdateMetadataParams,
} from "../src/utils/validation";

const CONTRACT_ID = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";

function expectValidationError(fn: () => void, expectedField: string): void {
  try {
    fn();
    expect.fail(`Expected ValidationError for field "${expectedField}"`);
  } catch (err) {
    expect(err).toBeInstanceOf(ValidationError);
    expect((err as ValidationError).field).toBe(expectedField);
  }
}

describe("validation utilities", () => {
  const accountA = Keypair.random().publicKey();
  const accountB = Keypair.random().publicKey();
  const validWasmHex = "ab".repeat(32);

  it("validates Stellar account addresses, contract IDs, and WASM hashes", () => {
    expect(isValidAccountAddress(accountA)).toBe(true);
    expect(isValidAccountAddress(CONTRACT_ID)).toBe(false);
    expect(isValidAccountAddress("not-an-address")).toBe(false);

    expect(isValidContractId(CONTRACT_ID)).toBe(true);
    expect(isValidContractId(accountA)).toBe(false);

    expect(isValidStellarAddress(accountA)).toBe(true);
    expect(isValidStellarAddress(CONTRACT_ID)).toBe(true);
    expect(isValidStellarAddress("")).toBe(false);

    expect(isValidWasmHash(validWasmHex)).toBe(true);
    expect(isValidWasmHash(`0x${validWasmHex}`)).toBe(true);
    expect(isValidWasmHash(new Uint8Array(32))).toBe(true);
    expect(isValidWasmHash("abcd")).toBe(false);
    expect(isValidWasmHash("zz".repeat(32))).toBe(false);
    expect(isValidWasmHash(new Uint8Array(31))).toBe(false);
  });

  it("validates initialize and create campaign parameters", () => {
    const validInit = {
      admin: accountA,
      creator: accountB,
      token: CONTRACT_ID,
      goal: 1_000_000_000n,
      deadline: 1_800_000_000,
      minContribution: 10_000_000n,
      platformConfig: { address: accountA, fee_bps: 250 },
      bonusGoal: 2_000_000_000n,
      bonusGoalDescription: "Stretch goal",
      tokenDecimals: 7,
    };
    expect(() => validateInitializeParams(validInit)).not.toThrow();

    expectValidationError(
      () => validateInitializeParams({ ...validInit, admin: "bad" }),
      "admin"
    );
    expectValidationError(
      () => validateInitializeParams({ ...validInit, creator: "bad" }),
      "creator"
    );
    expectValidationError(
      () => validateInitializeParams({ ...validInit, token: "bad" }),
      "token"
    );
    expectValidationError(
      () => validateInitializeParams({ ...validInit, goal: 0n }),
      "goal"
    );
    expectValidationError(
      () => validateInitializeParams({ ...validInit, minContribution: -1n }),
      "minContribution"
    );
    expectValidationError(
      () => validateInitializeParams({ ...validInit, deadline: 0 }),
      "deadline"
    );
    expectValidationError(
      () =>
        validateInitializeParams({
          ...validInit,
          platformConfig: { address: "bad", fee_bps: 250 },
        }),
      "platformConfig.address"
    );
    expectValidationError(
      () =>
        validateInitializeParams({
          ...validInit,
          platformConfig: { address: accountA, fee_bps: 10_000 },
        }),
      "platformConfig.fee_bps"
    );
    expectValidationError(
      () =>
        validateInitializeParams({
          ...validInit,
          bonusGoal: 1_000_000_000n,
        }),
      "bonusGoal"
    );
    expectValidationError(
      () =>
        validateInitializeParams({
          ...validInit,
          bonusGoalDescription: "",
        }),
      "bonusGoalDescription"
    );
    expectValidationError(
      () => validateInitializeParams({ ...validInit, tokenDecimals: 19 }),
      "tokenDecimals"
    );

    const validCreate = {
      creator: accountB,
      token: CONTRACT_ID,
      goal: 1_000_000_000n,
      deadline: 1_800_000_000,
      wasmHash: validWasmHex,
      minContribution: 10_000_000n,
    };
    expect(() => validateCreateCampaignParams(validCreate)).not.toThrow();
    expectValidationError(
      () => validateCreateCampaignParams({ ...validCreate, wasmHash: "deadbeef" }),
      "wasmHash"
    );
  });

  it("validates milestone schedules and metadata updates", () => {
    expect(() =>
      validateMilestoneSchedule(
        [
          { description: "Phase 1", amount: 400n },
          { description: "Phase 2", amount: 600n },
        ],
        1000n
      )
    ).not.toThrow();

    expectValidationError(() => validateMilestoneSchedule([]), "items");
    expectValidationError(
      () =>
        validateMilestoneSchedule(
          Array.from({ length: MAX_MILESTONES + 1 }, (_, i) => ({
            description: `M${i}`,
            amount: 10n,
          }))
        ),
      "items"
    );
    expectValidationError(
      () => validateMilestoneSchedule([{ description: "   ", amount: 100n }]),
      "items[0].description"
    );
    expectValidationError(
      () => validateMilestoneSchedule([{ description: "M1", amount: 0n }]),
      "items[0].amount"
    );
    expectValidationError(
      () =>
        validateMilestoneSchedule([{ description: "M1", amount: 500n }], 1000n),
      "items"
    );

    expect(() =>
      validateUpdateMetadataParams({ title: "New Title" })
    ).not.toThrow();
    expectValidationError(() => validateUpdateMetadataParams({}), "params");
    expectValidationError(
      () =>
        validateUpdateMetadataParams({
          description: "x".repeat(MAX_STRING_LEN + 1),
        }),
      "description"
    );
  });
});
