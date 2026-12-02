export type CampaignStatus = "Active" | "Successful" | "Refunded" | "Cancelled";

export type FactoryCampaignStatus = "Active" | "Cancelled" | "Expired" | "Flagged";

export type MilestoneStatus = "Pending" | "Approved" | "Rejected" | "Released";

export interface RoadmapItem {
  date: bigint;
  description: string;
}

export interface Milestone {
  id: number;
  description: string;
  amount: bigint;
  status: MilestoneStatus;
  yes_weight: bigint;
  no_weight: bigint;
  voting_deadline: bigint;
}

export interface MilestoneInput {
  description: string;
  amount: bigint | number | string;
}

export interface PlatformConfig {
  address: string;
  fee_bps: number;
}

export interface KycGateConfig {
  verifier: string;
  threshold: bigint;
  enabled: boolean;
  jurisdiction: string;
}

export interface CampaignStats {
  total_raised: bigint;
  goal: bigint;
  progress_bps: number;
  contributor_count: number;
  average_contribution: bigint;
  largest_contribution: bigint;
}

export interface CampaignSummary {
  title: string;
  description: string;
  status: CampaignStatus;
  stats: CampaignStats;
  deadline: bigint;
  token: string;
  creator: string;
  minContribution: bigint;
}

export interface InitializeCampaignParams {
  admin: string;
  creator: string;
  token: string;
  goal: bigint | number | string;
  deadline: bigint | number;
  minContribution: bigint | number | string;
  platformConfig?: PlatformConfig;
  bonusGoal?: bigint | number | string;
  bonusGoalDescription?: string;
  tokenDecimals: number;
}

export interface CreateCampaignParams {
  creator: string;
  token: string;
  goal: bigint | number | string;
  deadline: bigint | number;
  wasmHash: string | Uint8Array;
  minContribution: bigint | number | string;
  platformConfig?: PlatformConfig;
  bonusGoal?: bigint | number | string;
  bonusGoalDescription?: string;
}

export interface ConfigureKycGateParams {
  verifier: string;
  threshold: bigint | number | string;
  jurisdiction: string;
}

export interface UpdateMetadataParams {
  title?: string;
  description?: string;
  socials?: string;
}

export interface TxBuildOptions {
  fee?: string;
  timeoutSeconds?: number;
}

export interface BuiltTransaction {
  xdr: string;
  networkPassphrase: string;
}

export type SignerFn = (
  xdr: string,
  options: { networkPassphrase: string }
) => Promise<string>;
