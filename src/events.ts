import { rpc, scValToNative } from "@stellar/stellar-sdk";
import type { FactoryCampaignStatus } from "./types";
import { fromUnitEnumNative } from "./utils/scval";

export interface ContractEventMeta {
  id: string;
  contractId?: string;
  ledger: number;
  ledgerClosedAt: string;
  txHash: string;
  transactionIndex: number;
  operationIndex: number;
}

export type CrowdfundEvent =
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "initialized";
      creator: string;
      token: string;
      tokenDecimals: number;
      goal: bigint;
      deadline: bigint;
      minContribution: bigint;
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "contributed";
      backer: string;
      amount: bigint;
      totalRaised: bigint;
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "goal_reached";
      totalRaised: bigint;
      goal: bigint;
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "withdrawn";
      creator: string;
      amount: bigint;
      platformFee: bigint;
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "refunded";
      backer: string;
      amount: bigint;
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "cancelled";
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "transfer_skipped";
      participant: string;
      amount: bigint;
      context: string;
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "stretch_goal_reached";
      milestone: bigint;
      totalRaised: bigint;
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "fee_transferred";
      platform: string;
      fee: bigint;
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "nft_batch_minted";
      mintedCount: number;
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "milestones_proposed";
      creator: string;
      count: number;
      totalRaised: bigint;
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "milestone_vote_cast";
      milestoneId: number;
      voter: string;
      approve: boolean;
      weight: bigint;
      yesWeight: bigint;
      noWeight: bigint;
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "milestone_resolved";
      milestoneId: number;
      approved: boolean;
      yesWeight: bigint;
      noWeight: bigint;
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "milestone_released";
      milestoneId: number;
      creator: string;
      payout: bigint;
      platformFee: bigint;
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "milestone_refund_claimed";
      milestoneId: number;
      contributor: string;
      amount: bigint;
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "milestone_schedule_completed";
      totalReleased: bigint;
      totalRefunded: bigint;
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "kyc_gate_configured";
      verifier: string;
      threshold: bigint;
      jurisdiction: string;
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "kyc_gate_toggled";
      enabled: boolean;
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "metadata_updated";
      creator: string;
      updatedFields: string[];
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "upgrade";
      admin: string;
      currentWasmHash: Uint8Array;
      newWasmHash: Uint8Array;
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "rollback";
      admin: string;
      restoredHash: Uint8Array;
    })
  | (ContractEventMeta & {
      contract: "crowdfund";
      type: "keep_alive";
    });

export type FactoryEvent =
  | (ContractEventMeta & {
      contract: "factory";
      type: "campaign_created";
      campaign: string;
      creator: string;
      token: string;
      goal: bigint;
      deadline: bigint;
    })
  | (ContractEventMeta & {
      contract: "factory";
      type: "campaign_status_changed";
      campaign: string;
      status: FactoryCampaignStatus;
    });

export type StellarRaiseEvent = CrowdfundEvent | FactoryEvent;

export type GetContractEventsOptions =
  | {
      startLedger: number;
      endLedger?: number;
      cursor?: never;
      limit?: number;
      topics?: string[][];
    }
  | {
      cursor: string;
      startLedger?: never;
      endLedger?: never;
      limit?: number;
      topics?: string[][];
    };

export interface DecodedEventsPage<T> {
  events: T[];
  cursor: string;
  latestLedger: number;
  oldestLedger: number;
}

function toUint8Array(value: unknown): Uint8Array | undefined {
  if (value instanceof Uint8Array) {
    return new Uint8Array(value);
  }
  return undefined;
}

function extractContractId(
  contractId: rpc.Api.EventResponse["contractId"]
): string | undefined {
  if (!contractId) return undefined;
  if (typeof contractId === "string") return contractId;
  return contractId.contractId();
}

function extractMeta(event: rpc.Api.EventResponse): ContractEventMeta {
  return {
    id: event.id,
    contractId: extractContractId(event.contractId),
    ledger: event.ledger,
    ledgerClosedAt: event.ledgerClosedAt,
    txHash: event.txHash,
    transactionIndex: event.transactionIndex,
    operationIndex: event.operationIndex,
  };
}

/**
 * Decodes a raw Soroban `EventResponse` into a typed `CrowdfundEvent` or `FactoryEvent`.
 * Returns `undefined` if the event does not match a known Stellar Raise schema.
 */
export function decodeContractEvent(
  event: rpc.Api.EventResponse
): StellarRaiseEvent | undefined {
  const topic0 = event.topic?.[0];
  const topic1 = event.topic?.[1];
  if (!topic0 || !topic1) {
    return undefined;
  }

  let namespace: unknown;
  let name: unknown;
  let data: unknown;
  try {
    namespace = scValToNative(topic0);
    name = scValToNative(topic1);
    data = scValToNative(event.value);
  } catch {
    return undefined;
  }

  if (typeof namespace !== "string" || typeof name !== "string") {
    return undefined;
  }

  const meta = extractMeta(event);

  if (namespace === "campaign" && name === "initialized") {
    if (!Array.isArray(data) || data.length < 6) return undefined;
    return {
      ...meta,
      contract: "crowdfund",
      type: "initialized",
      creator: String(data[0]),
      token: String(data[1]),
      tokenDecimals: Number(data[2]),
      goal: BigInt(data[3]),
      deadline: BigInt(data[4]),
      minContribution: BigInt(data[5]),
    };
  }

  if (namespace === "factory") {
    switch (name) {
      case "campaign_created": {
        if (!Array.isArray(data) || data.length < 5) return undefined;
        return {
          ...meta,
          contract: "factory",
          type: "campaign_created",
          campaign: String(data[0]),
          creator: String(data[1]),
          token: String(data[2]),
          goal: BigInt(data[3]),
          deadline: BigInt(data[4]),
        };
      }
      case "campaign_status_changed": {
        if (!Array.isArray(data) || data.length < 2) return undefined;
        try {
          return {
            ...meta,
            contract: "factory",
            type: "campaign_status_changed",
            campaign: String(data[0]),
            status: fromUnitEnumNative<FactoryCampaignStatus>(data[1]),
          };
        } catch {
          return undefined;
        }
      }
      default:
        return undefined;
    }
  }

  if (namespace !== "crowdfund") {
    return undefined;
  }

  switch (name) {
    case "contributed": {
      if (!Array.isArray(data) || data.length < 3) return undefined;
      return {
        ...meta,
        contract: "crowdfund",
        type: "contributed",
        backer: String(data[0]),
        amount: BigInt(data[1]),
        totalRaised: BigInt(data[2]),
      };
    }
    case "goal_reached": {
      if (!Array.isArray(data) || data.length < 2) return undefined;
      return {
        ...meta,
        contract: "crowdfund",
        type: "goal_reached",
        totalRaised: BigInt(data[0]),
        goal: BigInt(data[1]),
      };
    }
    case "withdrawn": {
      if (!Array.isArray(data) || data.length < 3) return undefined;
      return {
        ...meta,
        contract: "crowdfund",
        type: "withdrawn",
        creator: String(data[0]),
        amount: BigInt(data[1]),
        platformFee: BigInt(data[2]),
      };
    }
    case "refunded": {
      if (!Array.isArray(data) || data.length < 2) return undefined;
      return {
        ...meta,
        contract: "crowdfund",
        type: "refunded",
        backer: String(data[0]),
        amount: BigInt(data[1]),
      };
    }
    case "cancelled":
      return { ...meta, contract: "crowdfund", type: "cancelled" };
    case "transfer_skipped": {
      if (!Array.isArray(data) || data.length < 3) return undefined;
      return {
        ...meta,
        contract: "crowdfund",
        type: "transfer_skipped",
        participant: String(data[0]),
        amount: BigInt(data[1]),
        context: String(data[2]),
      };
    }
    case "stretch_goal_reached": {
      if (!Array.isArray(data) || data.length < 2) return undefined;
      return {
        ...meta,
        contract: "crowdfund",
        type: "stretch_goal_reached",
        milestone: BigInt(data[0]),
        totalRaised: BigInt(data[1]),
      };
    }
    case "fee_transferred": {
      if (!Array.isArray(data) || data.length < 2) return undefined;
      return {
        ...meta,
        contract: "crowdfund",
        type: "fee_transferred",
        platform: String(data[0]),
        fee: BigInt(data[1]),
      };
    }
    case "nft_batch_minted": {
      if (typeof data !== "number" && typeof data !== "bigint") return undefined;
      return {
        ...meta,
        contract: "crowdfund",
        type: "nft_batch_minted",
        mintedCount: Number(data),
      };
    }
    case "milestones_proposed": {
      if (!Array.isArray(data) || data.length < 3) return undefined;
      return {
        ...meta,
        contract: "crowdfund",
        type: "milestones_proposed",
        creator: String(data[0]),
        count: Number(data[1]),
        totalRaised: BigInt(data[2]),
      };
    }
    case "milestone_vote_cast": {
      if (!Array.isArray(data) || data.length < 6) return undefined;
      return {
        ...meta,
        contract: "crowdfund",
        type: "milestone_vote_cast",
        milestoneId: Number(data[0]),
        voter: String(data[1]),
        approve: Boolean(data[2]),
        weight: BigInt(data[3]),
        yesWeight: BigInt(data[4]),
        noWeight: BigInt(data[5]),
      };
    }
    case "milestone_resolved": {
      if (!Array.isArray(data) || data.length < 4) return undefined;
      return {
        ...meta,
        contract: "crowdfund",
        type: "milestone_resolved",
        milestoneId: Number(data[0]),
        approved: Boolean(data[1]),
        yesWeight: BigInt(data[2]),
        noWeight: BigInt(data[3]),
      };
    }
    case "milestone_released": {
      if (!Array.isArray(data) || data.length < 4) return undefined;
      return {
        ...meta,
        contract: "crowdfund",
        type: "milestone_released",
        milestoneId: Number(data[0]),
        creator: String(data[1]),
        payout: BigInt(data[2]),
        platformFee: BigInt(data[3]),
      };
    }
    case "milestone_refund_claimed": {
      if (!Array.isArray(data) || data.length < 3) return undefined;
      return {
        ...meta,
        contract: "crowdfund",
        type: "milestone_refund_claimed",
        milestoneId: Number(data[0]),
        contributor: String(data[1]),
        amount: BigInt(data[2]),
      };
    }
    case "milestone_schedule_completed": {
      if (!Array.isArray(data) || data.length < 2) return undefined;
      return {
        ...meta,
        contract: "crowdfund",
        type: "milestone_schedule_completed",
        totalReleased: BigInt(data[0]),
        totalRefunded: BigInt(data[1]),
      };
    }
    case "kyc_gate_configured": {
      if (!Array.isArray(data) || data.length < 3) return undefined;
      return {
        ...meta,
        contract: "crowdfund",
        type: "kyc_gate_configured",
        verifier: String(data[0]),
        threshold: BigInt(data[1]),
        jurisdiction: String(data[2]),
      };
    }
    case "kyc_gate_toggled": {
      if (typeof data !== "boolean") return undefined;
      return {
        ...meta,
        contract: "crowdfund",
        type: "kyc_gate_toggled",
        enabled: data,
      };
    }
    case "metadata_updated": {
      if (!Array.isArray(data) || data.length < 2 || !Array.isArray(data[1])) {
        return undefined;
      }
      return {
        ...meta,
        contract: "crowdfund",
        type: "metadata_updated",
        creator: String(data[0]),
        updatedFields: data[1].map((field) => String(field)),
      };
    }
    case "upgrade": {
      if (!Array.isArray(data) || data.length < 3) return undefined;
      const currentWasmHash = toUint8Array(data[1]);
      const newWasmHash = toUint8Array(data[2]);
      if (!currentWasmHash || !newWasmHash) return undefined;
      return {
        ...meta,
        contract: "crowdfund",
        type: "upgrade",
        admin: String(data[0]),
        currentWasmHash,
        newWasmHash,
      };
    }
    case "rollback": {
      if (!Array.isArray(data) || data.length < 2) return undefined;
      const restoredHash = toUint8Array(data[1]);
      if (!restoredHash) return undefined;
      return {
        ...meta,
        contract: "crowdfund",
        type: "rollback",
        admin: String(data[0]),
        restoredHash,
      };
    }
    case "keep_alive":
      return { ...meta, contract: "crowdfund", type: "keep_alive" };
    default:
      return undefined;
  }
}

/**
 * Decodes a raw Soroban `EventResponse` if it is a known `CrowdfundEvent`.
 */
export function decodeCrowdfundEvent(
  event: rpc.Api.EventResponse
): CrowdfundEvent | undefined {
  const decoded = decodeContractEvent(event);
  return decoded?.contract === "crowdfund" ? decoded : undefined;
}

/**
 * Decodes a raw Soroban `EventResponse` if it is a known `FactoryEvent`.
 */
export function decodeFactoryEvent(
  event: rpc.Api.EventResponse
): FactoryEvent | undefined {
  const decoded = decodeContractEvent(event);
  return decoded?.contract === "factory" ? decoded : undefined;
}
