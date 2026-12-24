import {
  type CrowdfundEvent,
  type DecodedEventsPage,
  type GetContractEventsOptions,
  decodeCrowdfundEvent,
} from "../events";
import type {
  BuiltTransaction,
  CampaignStats,
  CampaignStatus,
  CampaignSummary,
  ConfigureKycGateParams,
  InitializeCampaignParams,
  KycGateConfig,
  Milestone,
  MilestoneInput,
  MilestoneStatus,
  PlatformConfig,
  RoadmapItem,
  TxBuildOptions,
  UpdateMetadataParams,
} from "../types";
import {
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
} from "../utils/scval";
import {
  validateInitializeParams,
  validateMilestoneSchedule,
  validatePositiveAmount,
  validateUpdateMetadataParams,
  validateWasmHash,
} from "../utils/validation";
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

  async status(): Promise<CampaignStatus> {
    const raw = await this.client.simulateRead<unknown>(this.contractId, "status");
    return fromUnitEnumNative<CampaignStatus>(raw);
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

  async nftContract(): Promise<string | undefined> {
    const raw = await this.client.simulateRead<string | null | undefined>(
      this.contractId,
      "nft_contract"
    );
    return nullToUndefined(raw);
  }

  nftClaimed(contributor: string): Promise<boolean> {
    return this.client.simulateRead<boolean>(this.contractId, "nft_claimed", [
      toAddressScVal(contributor),
    ]);
  }

  creator(): Promise<string> {
    return this.client.simulateRead<string>(this.contractId, "creator");
  }

  admin(): Promise<string> {
    return this.client.simulateRead<string>(this.contractId, "admin");
  }

  async platformConfig(): Promise<PlatformConfig | undefined> {
    const raw = await this.client.simulateRead<PlatformConfig | null | undefined>(
      this.contractId,
      "platform_config"
    );
    return nullToUndefined(raw);
  }

  tokenDecimals(): Promise<number> {
    return this.client.simulateRead<number>(this.contractId, "token_decimals");
  }

  pledgeAmount(pledger: string): Promise<bigint> {
    return this.client.simulateRead<bigint>(this.contractId, "pledge_amount", [
      toAddressScVal(pledger),
    ]);
  }

  totalPledged(): Promise<bigint> {
    return this.client.simulateRead<bigint>(this.contractId, "total_pledged");
  }

  stretchGoals(): Promise<bigint[]> {
    return this.client.simulateRead<bigint[]>(
      this.contractId,
      "stretch_goals"
    );
  }

  async getCampaignSummary(): Promise<CampaignSummary> {
    const [
      title,
      description,
      status,
      stats,
      deadline,
      token,
      creator,
      minContribution,
    ] = await Promise.all([
      this.title(),
      this.description(),
      this.status(),
      this.getStats(),
      this.deadline(),
      this.token(),
      this.creator(),
      this.minContribution(),
    ]);
    return {
      title,
      description,
      status,
      stats,
      deadline,
      token,
      creator,
      minContribution,
    };
  }

  async getEvents(
    options: GetContractEventsOptions
  ): Promise<DecodedEventsPage<CrowdfundEvent>> {
    const response = await this.client.getContractEvents(this.contractId, options);
    const events: CrowdfundEvent[] = [];
    for (const raw of response.events) {
      const decoded = decodeCrowdfundEvent(raw);
      if (decoded) {
        events.push(decoded);
      }
    }
    return {
      events,
      cursor: response.cursor,
      latestLedger: response.latestLedger,
      oldestLedger: response.oldestLedger,
    };
  }

  /**
   * Automatically paginates through all matching crowdfund events from `startLedger`
   * (or `cursor`) until no further events are returned.
   */
  async getAllEvents(
    options: GetContractEventsOptions,
    maxPages = 100
  ): Promise<CrowdfundEvent[]> {
    const all: CrowdfundEvent[] = [];
    let currentOptions: GetContractEventsOptions = options;
    for (let page = 0; page < maxPages; page++) {
      const res = await this.getEvents(currentOptions);
      all.push(...res.events);
      if (!res.cursor || res.events.length === 0) {
        break;
      }
      currentOptions = { cursor: res.cursor, limit: options.limit };
    }
    return all;
  }

  version(): Promise<number> {
    return this.client.simulateRead<number>(this.contractId, "version");
  }

  async bonusGoal(): Promise<bigint | undefined> {
    const raw = await this.client.simulateRead<bigint | null | undefined>(
      this.contractId,
      "bonus_goal"
    );
    return nullToUndefined(raw);
  }

  async bonusGoalDescription(): Promise<string | undefined> {
    const raw = await this.client.simulateRead<string | null | undefined>(
      this.contractId,
      "bonus_goal_description"
    );
    return nullToUndefined(raw);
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
    validateInitializeParams(params);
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
    validatePositiveAmount(amount, "amount");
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
    validatePositiveAmount(amount, "amount");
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
    validateUpdateMetadataParams(params);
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
    if (BigInt(date) <= 0n) {
      throw new RangeError("Roadmap date must be greater than zero.");
    }
    if (description.trim().length === 0 || description.length > 256) {
      throw new RangeError(
        "Roadmap description must be non-empty and at most 256 characters."
      );
    }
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
    validatePositiveAmount(milestone, "milestone");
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

  buildClaimNftTx(
    contributor: string,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "claim_nft",
      [toAddressScVal(contributor)],
      contributor,
      options
    );
  }

  buildUpgradeTx(
    admin: string,
    newWasmHash: string | Uint8Array,
    currentWasmHash: string | Uint8Array,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    validateWasmHash(newWasmHash, "newWasmHash");
    validateWasmHash(currentWasmHash, "currentWasmHash");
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

  async milestones(): Promise<Milestone[]> {
    const raw = await this.client.simulateRead<Milestone[]>(
      this.contractId,
      "milestones"
    );
    return raw.map((m) => ({
      ...m,
      status: fromUnitEnumNative<MilestoneStatus>(m.status),
    }));
  }

  async milestone(milestoneId: number): Promise<Milestone | undefined> {
    const raw = await this.client.simulateRead<Milestone | null | undefined>(
      this.contractId,
      "milestone",
      [toU32ScVal(milestoneId)]
    );
    const m = nullToUndefined(raw);
    if (!m) return undefined;
    return {
      ...m,
      status: fromUnitEnumNative<MilestoneStatus>(m.status),
    };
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
    validateMilestoneSchedule(items);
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

  async kycGateConfig(): Promise<KycGateConfig | undefined> {
    const raw = await this.client.simulateRead<KycGateConfig | null | undefined>(
      this.contractId,
      "kyc_gate_config"
    );
    return nullToUndefined(raw);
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
    if (BigInt(config.threshold) < 0n) {
      throw new RangeError("KYC threshold must be non-negative.");
    }
    if (
      config.jurisdiction.trim().length === 0 ||
      config.jurisdiction.length > 32
    ) {
      throw new RangeError(
        "KYC jurisdiction must be a non-empty symbol of at most 32 characters."
      );
    }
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
