import type {
  BuiltTransaction,
  CampaignStats,
  CampaignStatus,
  ConfigureKycGateParams,
  InitializeCampaignParams,
  KycGateConfig,
  Milestone,
  MilestoneInput,
  RoadmapItem,
  TxBuildOptions,
  UpdateMetadataParams,
} from "../types";
import {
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

  /**
   * @deprecated Use `buildRefundSingleTx` instead.
   */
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
    creator: string,
    params: UpdateMetadataParams,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "update_metadata",
      [
        toAddressScVal(creator),
        toOptionScVal(params.title, toStringScVal),
        toOptionScVal(params.description, toStringScVal),
        toOptionScVal(params.socials, toStringScVal),
      ],
      creator,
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
    creator: string,
    nftContract: string,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "set_nft_contract",
      [toAddressScVal(creator), toAddressScVal(nftContract)],
      creator,
      options
    );
  }

  buildUpgradeTx(
    admin: string,
    newWasmHash: string | Uint8Array,
    currentWasmHash: string | Uint8Array,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "upgrade",
      [toBytesScVal(newWasmHash), toBytesScVal(currentWasmHash)],
      admin,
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

  // ── Milestone Governance ──────────────────────────────────────────────────

  milestones(): Promise<Milestone[]> {
    return this.client.simulateRead<Milestone[]>(this.contractId, "milestones");
  }

  milestone(milestoneId: number): Promise<Milestone | undefined> {
    return this.client.simulateRead<Milestone | undefined>(
      this.contractId,
      "milestone",
      [toU32ScVal(milestoneId)]
    );
  }

  milestoneBasis(): Promise<bigint> {
    return this.client.simulateRead<bigint>(this.contractId, "milestone_basis");
  }

  hasVotedMilestone(milestoneId: number, voter: string): Promise<boolean> {
    return this.client.simulateRead<boolean>(
      this.contractId,
      "has_voted_milestone",
      [toU32ScVal(milestoneId), toAddressScVal(voter)]
    );
  }

  hasClaimedMilestoneRefund(
    milestoneId: number,
    contributor: string
  ): Promise<boolean> {
    return this.client.simulateRead<boolean>(
      this.contractId,
      "has_claimed_milestone_refund",
      [toU32ScVal(milestoneId), toAddressScVal(contributor)]
    );
  }

  buildProposeMilestonesTx(
    creator: string,
    items: MilestoneInput[],
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "propose_milestones",
      [toAddressScVal(creator), toMilestoneInputVecScVal(items)],
      creator,
      options
    );
  }

  buildVoteMilestoneTx(
    voter: string,
    milestoneId: number,
    approve: boolean,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "vote_milestone",
      [toAddressScVal(voter), toU32ScVal(milestoneId), toBoolScVal(approve)],
      voter,
      options
    );
  }

  buildFinalizeMilestoneVoteTx(
    sourcePublicKey: string,
    milestoneId: number,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "finalize_milestone_vote",
      [toU32ScVal(milestoneId)],
      sourcePublicKey,
      options
    );
  }

  buildReleaseMilestoneTx(
    creator: string,
    milestoneId: number,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "release_milestone",
      [toAddressScVal(creator), toU32ScVal(milestoneId)],
      creator,
      options
    );
  }

  buildClaimMilestoneRefundTx(
    contributor: string,
    milestoneId: number,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "claim_milestone_refund",
      [toAddressScVal(contributor), toU32ScVal(milestoneId)],
      contributor,
      options
    );
  }

  // ── KYC Gate ──────────────────────────────────────────────────────────────

  kycGateConfig(): Promise<KycGateConfig | undefined> {
    return this.client.simulateRead<KycGateConfig | undefined>(
      this.contractId,
      "kyc_gate_config"
    );
  }

  kycGatePreview(who: string, amount: bigint | number | string): Promise<boolean> {
    return this.client.simulateRead<boolean>(
      this.contractId,
      "kyc_gate_preview",
      [toAddressScVal(who), toI128ScVal(amount)]
    );
  }

  buildConfigureKycGateTx(
    admin: string,
    config: ConfigureKycGateParams,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "configure_kyc_gate",
      [
        toAddressScVal(admin),
        toAddressScVal(config.verifier),
        toI128ScVal(config.threshold),
        toSymbolScVal(config.jurisdiction),
      ],
      admin,
      options
    );
  }

  buildSetKycGateEnabledTx(
    admin: string,
    enabled: boolean,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "set_kyc_gate_enabled",
      [toAddressScVal(admin), toBoolScVal(enabled)],
      admin,
      options
    );
  }
}
