import { xdr } from "@stellar/stellar-sdk";

/**
 * Error codes matching `ContractError` in `apps/contracts/crowdfund/src/lib.rs`.
 */
export enum ContractErrorCode {
  AlreadyInitialized = 1,
  CampaignEnded = 2,
  CampaignStillActive = 3,
  GoalNotReached = 4,
  GoalReached = 5,
  Overflow = 6,
  NothingToRefund = 7,
  InvalidGoal = 8,
  InvalidMinContribution = 9,
  DeadlineTooSoon = 10,
  InvalidPlatformFee = 11,
  InvalidBonusGoal = 12,
  InvalidBonusGoalDescription = 13,
  ZeroAmount = 14,
  BelowMinimum = 15,
  CampaignNotActive = 16,
  Unauthorized = 17,
  InvalidParameter = 18,
  MilestonesAlreadyProposed = 19,
  InvalidMilestoneSchedule = 20,
  MilestoneNotFound = 21,
  MilestoneNotPending = 22,
  MilestoneNotApproved = 23,
  AlreadyVoted = 24,
  NoContributionWeight = 25,
  MilestoneModeActive = 26,
  MilestoneNotRejected = 27,
  KycRequired = 28,
  KycGateNotConfigured = 29,
  InvalidTokenAddress = 30,
  FeeOverflow = 31,
  FeeDivisionByZero = 32,
  CreatorPayoutUnderflow = 33,
}

export const CONTRACT_ERROR_MESSAGES: Record<ContractErrorCode, string> = {
  [ContractErrorCode.AlreadyInitialized]: "Campaign contract is already initialized.",
  [ContractErrorCode.CampaignEnded]: "Campaign deadline has already passed.",
  [ContractErrorCode.CampaignStillActive]: "Campaign is still active.",
  [ContractErrorCode.GoalNotReached]: "Campaign funding goal has not been reached.",
  [ContractErrorCode.GoalReached]: "Campaign funding goal has already been reached.",
  [ContractErrorCode.Overflow]: "Arithmetic overflow occurred.",
  [ContractErrorCode.NothingToRefund]: "No contribution or pledge is available to refund.",
  [ContractErrorCode.InvalidGoal]: "Campaign goal must be greater than zero.",
  [ContractErrorCode.InvalidMinContribution]: "Minimum contribution must be greater than zero.",
  [ContractErrorCode.DeadlineTooSoon]: "Campaign deadline is too soon.",
  [ContractErrorCode.InvalidPlatformFee]: "Platform fee basis points must be less than 10,000.",
  [ContractErrorCode.InvalidBonusGoal]: "Bonus goal must be strictly greater than the main goal.",
  [ContractErrorCode.InvalidBonusGoalDescription]: "Bonus goal description is invalid.",
  [ContractErrorCode.ZeroAmount]: "Amount must be greater than zero.",
  [ContractErrorCode.BelowMinimum]: "Contribution is below the campaign minimum.",
  [ContractErrorCode.CampaignNotActive]: "Campaign is not active.",
  [ContractErrorCode.Unauthorized]: "Caller is not authorized to perform this action.",
  [ContractErrorCode.InvalidParameter]: "Invalid parameter provided.",
  [ContractErrorCode.MilestonesAlreadyProposed]: "Milestone schedule has already been proposed.",
  [ContractErrorCode.InvalidMilestoneSchedule]: "Milestone schedule is invalid.",
  [ContractErrorCode.MilestoneNotFound]: "Milestone with the specified ID was not found.",
  [ContractErrorCode.MilestoneNotPending]: "Milestone is not pending or its voting window has closed.",
  [ContractErrorCode.MilestoneNotApproved]: "Milestone has not been approved.",
  [ContractErrorCode.AlreadyVoted]: "Address has already voted on this milestone.",
  [ContractErrorCode.NoContributionWeight]: "Address has no recorded contribution weight.",
  [ContractErrorCode.MilestoneModeActive]: "Action is blocked while milestone mode is active.",
  [ContractErrorCode.MilestoneNotRejected]: "Milestone has not been rejected.",
  [ContractErrorCode.KycRequired]: "KYC verification is required above the configured threshold.",
  [ContractErrorCode.KycGateNotConfigured]: "KYC gate has not been configured for this campaign.",
  [ContractErrorCode.InvalidTokenAddress]: "Token address does not implement the SEP-41 interface.",
  [ContractErrorCode.FeeOverflow]: "Arithmetic overflow while computing platform fee.",
  [ContractErrorCode.FeeDivisionByZero]: "Division by zero while computing platform fee.",
  [ContractErrorCode.CreatorPayoutUnderflow]: "Arithmetic underflow while computing creator payout.",
};

export class StellarRaiseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StellarRaiseError";
  }
}

export class ContractInvocationError extends StellarRaiseError {
  readonly code?: ContractErrorCode;
  readonly rawError?: unknown;

  constructor(message: string, code?: ContractErrorCode, rawError?: unknown) {
    super(message);
    this.name = "ContractInvocationError";
    this.code = code;
    this.rawError = rawError;
  }
}

export class SimulationError extends StellarRaiseError {
  readonly rawError?: unknown;

  constructor(message: string, rawError?: unknown) {
    super(message);
    this.name = "SimulationError";
    this.rawError = rawError;
  }
}

export class ValidationError extends StellarRaiseError {
  readonly field?: string;

  constructor(message: string, field?: string) {
    super(message);
    this.name = "ValidationError";
    this.field = field;
  }
}

function safeErrorToText(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  if (error === null || error === undefined) return "";
  try {
    return JSON.stringify(error, (_, v) =>
      typeof v === "bigint" ? v.toString() : v
    );
  } catch {
    return String(error);
  }
}

function toValidContractErrorCode(num: number): ContractErrorCode | undefined {
  if (Number.isInteger(num) && num in ContractErrorCode) {
    return num as ContractErrorCode;
  }
  return undefined;
}

function extractContractCodeFromScValOrError(
  scErr: xdr.ScError
): ContractErrorCode | undefined {
  if (scErr.switch().name === "sceContract") {
    return toValidContractErrorCode(scErr.contractCode());
  }
  return undefined;
}

function extractContractCodeFromTransactionResult(
  result: xdr.TransactionResult
): ContractErrorCode | undefined {
  try {
    const inner = result.result();
    if (inner.switch().name !== "txFailed") {
      return undefined;
    }
    for (const opResult of inner.results()) {
      if (opResult.switch().name !== "opInner") continue;
      const opTr = opResult.tr();
      if (opTr.switch().name !== "invokeHostFunction") continue;
      const ihf = opTr.invokeHostFunctionResult();
      // Check if invokeHostFunctionResult has a contract error or trap
      if (ihf.switch().name === "invokeHostFunctionTrapped") {
        // The actual contract error code is typically in diagnosticEventsXdr
        continue;
      }
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function extractContractCodeFromDiagnosticEvents(
  events: unknown
): ContractErrorCode | undefined {
  if (!Array.isArray(events)) return undefined;
  for (const item of events) {
    try {
      const diag =
        typeof item === "string"
          ? xdr.DiagnosticEvent.fromXDR(item, "base64")
          : item instanceof xdr.DiagnosticEvent
            ? item
            : undefined;
      if (!diag) continue;
      const body = diag.event().body().v0();
      for (const topic of body.topics()) {
        if (topic.switch().name === "scvError") {
          const code = extractContractCodeFromScValOrError(topic.error());
          if (code !== undefined) return code;
        }
      }
      const data = body.data();
      if (data.switch().name === "scvError") {
        const code = extractContractCodeFromScValOrError(data.error());
        if (code !== undefined) return code;
      }
    } catch {
      // ignore malformed diagnostic event
    }
  }
  return undefined;
}

/**
 * Extracts a numeric `ContractErrorCode` from a Soroban RPC error string,
 * `xdr.TransactionResult`, `GetFailedTransactionResponse`, or base64 XDR.
 */
export function parseContractErrorCode(error: unknown): ContractErrorCode | undefined {
  if (error instanceof xdr.TransactionResult) {
    const code = extractContractCodeFromTransactionResult(error);
    if (code !== undefined) return code;
  }

  if (error && typeof error === "object") {
    const obj = error as Record<string, unknown>;
    if ("diagnosticEventsXdr" in obj) {
      const diagCode = extractContractCodeFromDiagnosticEvents(
        obj.diagnosticEventsXdr
      );
      if (diagCode !== undefined) return diagCode;
    }
    if (obj.resultXdr instanceof xdr.TransactionResult) {
      const code = extractContractCodeFromTransactionResult(obj.resultXdr);
      if (code !== undefined) return code;
    }
    if (typeof obj.resultXdr === "string") {
      try {
        const parsed = xdr.TransactionResult.fromXDR(obj.resultXdr, "base64");
        const code = extractContractCodeFromTransactionResult(parsed);
        if (code !== undefined) return code;
      } catch {
        // fall through to text regex
      }
    }
  }

  const text = safeErrorToText(error);

  const match = text.match(/Error\(Contract,\s*#(\d+)\)/);
  if (!match?.[1]) return undefined;

  return toValidContractErrorCode(Number(match[1]));
}

/**
 * Type guard checking whether an unknown error is a `ContractInvocationError`
 * (optionally matching a specific `ContractErrorCode`).
 */
export function isContractError(
  error: unknown,
  code?: ContractErrorCode
): error is ContractInvocationError {
  if (!(error instanceof ContractInvocationError)) {
    return false;
  }
  return code === undefined || error.code === code;
}

/**
 * Formats any SDK, contract, or unknown error into a human-readable message.
 */
export function formatStellarRaiseError(error: unknown): string {
  if (error instanceof ContractInvocationError) {
    if (error.code !== undefined && error.code in CONTRACT_ERROR_MESSAGES) {
      return CONTRACT_ERROR_MESSAGES[error.code];
    }
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === "string") {
    return error;
  }
  return String(error);
}
