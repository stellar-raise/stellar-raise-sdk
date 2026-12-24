import { StrKey } from "@stellar/stellar-sdk";
import {
  BPS_DENOMINATOR,
  MAX_MILESTONES,
  MAX_STRING_LEN,
} from "../constants";
import { ValidationError } from "../errors";
import type {
  CreateCampaignParams,
  InitializeCampaignParams,
  MilestoneInput,
  PlatformConfig,
  UpdateMetadataParams,
} from "../types";

export function isValidAccountAddress(address: string): boolean {
  return typeof address === "string" && StrKey.isValidEd25519PublicKey(address);
}

export function isValidContractId(contractId: string): boolean {
  return typeof contractId === "string" && StrKey.isValidContract(contractId);
}

export function isValidStellarAddress(address: string): boolean {
  return isValidAccountAddress(address) || isValidContractId(address);
}

export function isValidWasmHash(wasmHash: string | Uint8Array): boolean {
  if (wasmHash instanceof Uint8Array) {
    return wasmHash.byteLength === 32;
  }
  if (typeof wasmHash !== "string") {
    return false;
  }
  const normalized =
    wasmHash.startsWith("0x") || wasmHash.startsWith("0X")
      ? wasmHash.slice(2)
      : wasmHash;
  return /^[0-9a-fA-F]{64}$/.test(normalized);
}

function parseBigIntField(value: bigint | number | string, field: string): bigint {
  try {
    return BigInt(value);
  } catch {
    throw new ValidationError(`Invalid numeric value for ${field}.`, field);
  }
}

function validatePlatformConfig(platformConfig: PlatformConfig): void {
  if (!isValidStellarAddress(platformConfig.address)) {
    throw new ValidationError(
      "Platform fee recipient must be a valid Stellar address.",
      "platformConfig.address"
    );
  }
  if (
    !Number.isInteger(platformConfig.fee_bps) ||
    platformConfig.fee_bps < 0 ||
    platformConfig.fee_bps >= BPS_DENOMINATOR
  ) {
    throw new ValidationError(
      `Platform fee basis points must be an integer between 0 and ${BPS_DENOMINATOR - 1}.`,
      "platformConfig.fee_bps"
    );
  }
}

function validateCampaignCommonParams(params: {
  creator: string;
  token: string;
  goal: bigint | number | string;
  deadline: bigint | number;
  minContribution: bigint | number | string;
  platformConfig?: PlatformConfig;
  bonusGoal?: bigint | number | string;
  bonusGoalDescription?: string;
}): void {
  if (!isValidStellarAddress(params.creator)) {
    throw new ValidationError(
      "Creator must be a valid Stellar address.",
      "creator"
    );
  }
  if (!isValidStellarAddress(params.token)) {
    throw new ValidationError("Token must be a valid Stellar address.", "token");
  }

  const goal = parseBigIntField(params.goal, "goal");
  if (goal <= 0n) {
    throw new ValidationError("Campaign goal must be greater than zero.", "goal");
  }

  const minContribution = parseBigIntField(
    params.minContribution,
    "minContribution"
  );
  if (minContribution <= 0n) {
    throw new ValidationError(
      "Minimum contribution must be greater than zero.",
      "minContribution"
    );
  }

  const deadline = parseBigIntField(params.deadline, "deadline");
  if (deadline <= 0n) {
    throw new ValidationError(
      "Campaign deadline must be greater than zero.",
      "deadline"
    );
  }

  if (params.platformConfig !== undefined) {
    validatePlatformConfig(params.platformConfig);
  }

  if (params.bonusGoal !== undefined) {
    const bonusGoal = parseBigIntField(params.bonusGoal, "bonusGoal");
    if (bonusGoal <= goal) {
      throw new ValidationError(
        "Bonus goal must be strictly greater than the main goal.",
        "bonusGoal"
      );
    }
  }

  if (params.bonusGoalDescription !== undefined) {
    if (
      params.bonusGoalDescription.length === 0 ||
      params.bonusGoalDescription.length > MAX_STRING_LEN
    ) {
      throw new ValidationError(
        `Bonus goal description must be between 1 and ${MAX_STRING_LEN} characters.`,
        "bonusGoalDescription"
      );
    }
  }
}

/**
 * Validates parameters for `CrowdfundClient.buildInitializeTx` before building a transaction.
 */
export function validateInitializeParams(params: InitializeCampaignParams): void {
  if (!isValidStellarAddress(params.admin)) {
    throw new ValidationError("Admin must be a valid Stellar address.", "admin");
  }
  validateCampaignCommonParams(params);
  if (
    !Number.isInteger(params.tokenDecimals) ||
    params.tokenDecimals < 0 ||
    params.tokenDecimals > 18
  ) {
    throw new ValidationError(
      "Token decimals must be an integer between 0 and 18.",
      "tokenDecimals"
    );
  }
}

/**
 * Validates parameters for `FactoryClient.buildCreateCampaignTx` before building a transaction.
 */
export function validateCreateCampaignParams(params: CreateCampaignParams): void {
  validateCampaignCommonParams(params);
  if (!isValidWasmHash(params.wasmHash)) {
    throw new ValidationError(
      "WASM hash must be a 32-byte Uint8Array or 64-character hex string.",
      "wasmHash"
    );
  }
}

/**
 * Validates a milestone schedule for `CrowdfundClient.buildProposeMilestonesTx`.
 */
export function validateMilestoneSchedule(
  items: MilestoneInput[],
  totalRaised?: bigint | number | string
): void {
  if (items.length === 0 || items.length > MAX_MILESTONES) {
    throw new ValidationError(
      `Milestone schedule must contain between 1 and ${MAX_MILESTONES} items.`,
      "items"
    );
  }

  let total = 0n;
  for (let i = 0; i < items.length; i++) {
    const item = items[i]!;
    if (
      item.description.trim().length === 0 ||
      item.description.length > MAX_STRING_LEN
    ) {
      throw new ValidationError(
        `Milestone ${i} description must be non-empty and at most ${MAX_STRING_LEN} characters.`,
        `items[${i}].description`
      );
    }
    const amount = parseBigIntField(item.amount, `items[${i}].amount`);
    if (amount <= 0n) {
      throw new ValidationError(
        `Milestone ${i} amount must be greater than zero.`,
        `items[${i}].amount`
      );
    }
    total += amount;
  }

  if (totalRaised !== undefined) {
    const expected = parseBigIntField(totalRaised, "totalRaised");
    if (total !== expected) {
      throw new ValidationError(
        `Milestone amounts sum (${total}) must equal totalRaised (${expected}).`,
        "items"
      );
    }
  }
}

/**
 * Validates parameters for `CrowdfundClient.buildUpdateMetadataTx`.
 */
export function validateUpdateMetadataParams(params: UpdateMetadataParams): void {
  const fields: Array<keyof UpdateMetadataParams> = [
    "title",
    "description",
    "socials",
  ];
  const hasAny = fields.some((field) => params[field] !== undefined);
  if (!hasAny) {
    throw new ValidationError(
      "At least one metadata field (title, description, or socials) must be provided.",
      "params"
    );
  }

  let totalLength = 0;
  for (const field of fields) {
    const value = params[field];
    if (value !== undefined) {
      if (value.length > MAX_STRING_LEN) {
        throw new ValidationError(
          `${field} must be at most ${MAX_STRING_LEN} characters.`,
          field
        );
      }
      totalLength += value.length;
    }
  }
  if (totalLength > MAX_STRING_LEN * 5) {
    throw new ValidationError(
      `Combined metadata length must be at most ${MAX_STRING_LEN * 5} characters.`,
      "params"
    );
  }
}

/**
 * Validates that a token amount is strictly positive (> 0).
 */
export function validatePositiveAmount(
  value: bigint | number | string,
  field = "amount"
): void {
  const parsed = parseBigIntField(value, field);
  if (parsed <= 0n) {
    throw new ValidationError(`${field} must be greater than zero.`, field);
  }
}

/**
 * Validates that a WASM hash is exactly 32 bytes (64 hex chars or 32-byte Uint8Array).
 */
export function validateWasmHash(
  hash: string | Uint8Array,
  field = "wasmHash"
): void {
  if (hash instanceof Uint8Array) {
    if (hash.length !== 32) {
      throw new ValidationError(`${field} must be exactly 32 bytes.`, field);
    }
    return;
  }
  const normalized = hash.startsWith("0x") || hash.startsWith("0X") ? hash.slice(2) : hash;
  if (!/^[0-9a-fA-F]{64}$/.test(normalized)) {
    throw new ValidationError(`${field} must be a 32-byte (64-char) hex string.`, field);
  }
}
