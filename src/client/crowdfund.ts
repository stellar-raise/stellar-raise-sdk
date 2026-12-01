import type {
  CampaignStats,
  CampaignStatus,
  RoadmapItem,
} from "../types";
import { toAddressScVal } from "../utils/scval";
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
}
