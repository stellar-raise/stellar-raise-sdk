import type {
  BuiltTransaction,
  CampaignStats,
  CampaignStatus,
  InitializeCampaignParams,
  RoadmapItem,
  TxBuildOptions,
  UpdateMetadataParams,
} from "../types";
import {
  toAddressScVal,
  toBytesScVal,
  toI128ScVal,
  toOptionScVal,
  toPlatformConfigScVal,
  toStringScVal,
  toU32ScVal,
  toU64ScVal,
} from "../utils/scval";
import { SorobanClient, type SorobanClientConfig } from "./soroban";

export class CrowdfundClient {
  readonly contractId: string;
  readonly client: SorobanClient;

  constructor(
    contractId: string,
    clientOrConfig: SorobanClient | SorobanClientConfig = {}
  ) {
    this.contractId = contractId;
    this.client =
      clientOrConfig instanceof SorobanClient
        ? clientOrConfig
        : new SorobanClient(clientOrConfig);
  }

  // ── Read & Query Methods ──────────────────────────────────────────────────

  status(): Promise<CampaignStatus> {
    return this.client.simulateRead<CampaignStatus>(this.contractId, "status");
  }

  totalRaised(): Promise<bigint> {
    return this.client.simulateRead<bigint>(this.contractId, "total_raised");
  }

  goal(): Promise<bigint> {
    return this.client.simulateRead<bigint>(this.contractId, "goal");
  }

  deadline(): Promise<bigint> {
    return this.client.simulateRead<bigint>(this.contractId, "deadline");
  }

  contribution(contributor: string): Promise<bigint> {
    return this.client.simulateRead<bigint>(this.contractId, "contribution", [
      toAddressScVal(contributor),
    ]);
  }

  contributors(): Promise<string[]> {
    return this.client.simulateRead<string[]>(this.contractId, "contributors");
  }

  minContribution(): Promise<bigint> {
    return this.client.simulateRead<bigint>(
      this.contractId,
      "min_contribution"
    );
  }

  getStats(): Promise<CampaignStats> {
    return this.client.simulateRead<CampaignStats>(
      this.contractId,
      "get_stats"
    );
  }

  title(): Promise<string> {
    return this.client.simulateRead<string>(this.contractId, "title");
  }

  description(): Promise<string> {
    return this.client.simulateRead<string>(this.contractId, "description");
  }

  socials(): Promise<string> {
    return this.client.simulateRead<string>(this.contractId, "socials");
  }

  token(): Promise<string> {
    return this.client.simulateRead<string>(this.contractId, "token");
  }

  nftContract(): Promise<string | undefined> {
    return this.client.simulateRead<string | undefined>(
      this.contractId,
      "nft_contract"
    );
  }

  version(): Promise<number> {
    return this.client.simulateRead<number>(this.contractId, "version");
  }

  bonusGoal(): Promise<bigint | undefined> {
    return this.client.simulateRead<bigint | undefined>(
      this.contractId,
      "bonus_goal"
    );
  }

  bonusGoalDescription(): Promise<string | undefined> {
    return this.client.simulateRead<string | undefined>(
      this.contractId,
      "bonus_goal_description"
    );
  }

  bonusGoalReached(): Promise<boolean> {
    return this.client.simulateRead<boolean>(
      this.contractId,
      "bonus_goal_reached"
    );
  }

  bonusGoalProgressBps(): Promise<number> {
    return this.client.simulateRead<number>(
      this.contractId,
      "bonus_goal_progress_bps"
    );
  }

  roadmap(): Promise<RoadmapItem[]> {
    return this.client.simulateRead<RoadmapItem[]>(this.contractId, "roadmap");
  }

  currentMilestone(): Promise<bigint> {
    return this.client.simulateRead<bigint>(
      this.contractId,
      "current_milestone"
    );
  }

  // ── Lifecycle & Metadata Transaction Builders ─────────────────────────────

  buildInitializeTx(
    sourcePublicKey: string,
    params: InitializeCampaignParams,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "initialize",
      [
        toAddressScVal(params.admin),
        toAddressScVal(params.creator),
        toAddressScVal(params.token),
        toI128ScVal(params.goal),
        toU64ScVal(params.deadline),
        toI128ScVal(params.minContribution),
        toOptionScVal(params.platformConfig, toPlatformConfigScVal),
        toOptionScVal(params.bonusGoal, toI128ScVal),
        toOptionScVal(params.bonusGoalDescription, toStringScVal),
        toU32ScVal(params.tokenDecimals),
      ],
      sourcePublicKey,
      options
    );
  }

  buildContributeTx(
    contributor: string,
    amount: bigint | number | string,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "contribute",
      [toAddressScVal(contributor), toI128ScVal(amount)],
      contributor,
      options
    );
  }

  buildPledgeTx(
    pledger: string,
    amount: bigint | number | string,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "pledge",
      [toAddressScVal(pledger), toI128ScVal(amount)],
      pledger,
      options
    );
  }

  buildCollectPledgesTx(
    sourcePublicKey: string,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "collect_pledges",
      [],
      sourcePublicKey,
      options
    );
  }

  buildWithdrawTx(
    sourcePublicKey: string,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "withdraw",
      [],
      sourcePublicKey,
      options
    );
  }

  buildRefundTx(
    sourcePublicKey: string,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "refund",
      [],
      sourcePublicKey,
      options
    );
  }

  buildRefundSingleTx(
    contributor: string,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "refund_single",
      [toAddressScVal(contributor)],
      contributor,
      options
    );
  }

  buildCancelTx(
    sourcePublicKey: string,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "cancel",
      [],
      sourcePublicKey,
      options
    );
  }

  buildKeepAliveTx(
    sourcePublicKey: string,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "keep_alive",
      [],
      sourcePublicKey,
      options
    );
  }

  buildUpdateMetadataTx(
    sourcePublicKey: string,
    params: UpdateMetadataParams,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "update_metadata",
      [
        toStringScVal(params.title),
        toStringScVal(params.description),
        toStringScVal(params.socials),
      ],
      sourcePublicKey,
      options
    );
  }

  buildAddRoadmapItemTx(
    sourcePublicKey: string,
    date: bigint | number,
    description: string,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "add_roadmap_item",
      [toU64ScVal(date), toStringScVal(description)],
      sourcePublicKey,
      options
    );
  }

  buildAddStretchGoalTx(
    sourcePublicKey: string,
    milestone: bigint | number | string,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "add_stretch_goal",
      [toI128ScVal(milestone)],
      sourcePublicKey,
      options
    );
  }

  buildSetNftContractTx(
    sourcePublicKey: string,
    nftContract: string,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "set_nft_contract",
      [toAddressScVal(nftContract)],
      sourcePublicKey,
      options
    );
  }

  buildUpgradeTx(
    sourcePublicKey: string,
    newWasmHash: string | Uint8Array,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "upgrade",
      [toBytesScVal(newWasmHash)],
      sourcePublicKey,
      options
    );
  }

  buildRollbackUpgradeTx(
    sourcePublicKey: string,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "rollback_upgrade",
      [],
      sourcePublicKey,
      options
    );
  }
}
