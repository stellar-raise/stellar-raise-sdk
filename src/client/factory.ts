import {
  type DecodedEventsPage,
  type FactoryEvent,
  type GetContractEventsOptions,
  decodeFactoryEvent,
} from "../events";
import type {
  BuiltTransaction,
  CampaignSummary,
  CreateCampaignParams,
  FactoryCampaignStatus,
  TxBuildOptions,
} from "../types";
import {
  fromUnitEnumNative,
  toAddressScVal,
  toBytesScVal,
  toI128ScVal,
  toOptionScVal,
  toPlatformConfigScVal,
  toStringScVal,
  toU32ScVal,
  toU64ScVal,
  toUnitEnumScVal,
} from "../utils/scval";
import { validateCreateCampaignParams } from "../utils/validation";
import { CrowdfundClient } from "./crowdfund";
import { SorobanClient, type SorobanClientConfig } from "./soroban";

export interface CampaignSummaryWithId extends CampaignSummary {
  contractId: string;
}

export interface GetCampaignSummariesOptions {
  activeOnly?: boolean;
  pageSize?: number;
  concurrency?: number;
  /** When true, campaigns that fail RPC simulation are skipped instead of rejecting the whole batch. */
  settled?: boolean;
}

export class FactoryClient {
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

  admin(): Promise<string> {
    return this.client.simulateRead<string>(this.contractId, "admin");
  }

  campaigns(): Promise<string[]> {
    return this.client.simulateRead<string[]>(this.contractId, "campaigns");
  }

  campaignCount(): Promise<number> {
    return this.client.simulateRead<number>(this.contractId, "campaign_count");
  }

  campaignsPage(offset: number, limit: number): Promise<string[]> {
    return this.client.simulateRead<string[]>(
      this.contractId,
      "campaigns_page",
      [toU32ScVal(offset), toU32ScVal(limit)]
    );
  }

  activeCampaignsPage(offset: number, limit: number): Promise<string[]> {
    return this.client.simulateRead<string[]>(
      this.contractId,
      "active_campaigns_page",
      [toU32ScVal(offset), toU32ScVal(limit)]
    );
  }

  async campaignStatus(campaign: string): Promise<FactoryCampaignStatus> {
    const raw = await this.client.simulateRead<unknown>(
      this.contractId,
      "campaign_status",
      [toAddressScVal(campaign)]
    );
    return fromUnitEnumNative<FactoryCampaignStatus>(raw);
  }

  async getAllCampaigns(pageSize = 50): Promise<string[]> {
    if (!Number.isInteger(pageSize) || pageSize <= 0) {
      throw new RangeError("pageSize must be a positive integer");
    }
    const all: string[] = [];
    for (let offset = 0; ; offset += pageSize) {
      const page = await this.campaignsPage(offset, pageSize);
      all.push(...page);
      if (page.length < pageSize) break;
    }
    return all;
  }

  async getAllActiveCampaigns(pageSize = 50): Promise<string[]> {
    if (!Number.isInteger(pageSize) || pageSize <= 0) {
      throw new RangeError("pageSize must be a positive integer");
    }
    const all: string[] = [];
    for (let offset = 0; ; offset += pageSize) {
      const page = await this.activeCampaignsPage(offset, pageSize);
      all.push(...page);
      if (page.length < pageSize) break;
    }
    return all;
  }

  getCampaignClient(campaignId: string): CrowdfundClient {
    return new CrowdfundClient(campaignId, this.client);
  }

  async getCampaignSummaries(
    options: GetCampaignSummariesOptions = {}
  ): Promise<CampaignSummaryWithId[]> {
    const {
      activeOnly = true,
      pageSize = 50,
      concurrency = 5,
      settled = false,
    } = options;
    if (!Number.isInteger(concurrency) || concurrency <= 0) {
      throw new RangeError("concurrency must be a positive integer");
    }

    const addresses = activeOnly
      ? await this.getAllActiveCampaigns(pageSize)
      : await this.getAllCampaigns(pageSize);

    if (addresses.length === 0) {
      return [];
    }

    const results = new Array<CampaignSummaryWithId | undefined>(addresses.length);
    let nextIndex = 0;

    const worker = async () => {
      while (nextIndex < addresses.length) {
        const index = nextIndex++;
        const contractId = addresses[index]!;
        try {
          const summary = await this.getCampaignClient(contractId).getCampaignSummary();
          results[index] = { contractId, ...summary };
        } catch (err) {
          if (!settled) {
            throw err;
          }
        }
      }
    };

    const workerCount = Math.min(concurrency, addresses.length);
    await Promise.all(Array.from({ length: workerCount }, () => worker()));

    return results.filter((item): item is CampaignSummaryWithId => item !== undefined);
  }

  async getEvents(
    options: GetContractEventsOptions
  ): Promise<DecodedEventsPage<FactoryEvent>> {
    const response = await this.client.getContractEvents(this.contractId, options);
    const events: FactoryEvent[] = [];
    for (const raw of response.events) {
      const decoded = decodeFactoryEvent(raw);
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
   * Automatically paginates through all matching factory events.
   */
  async getAllEvents(
    options: GetContractEventsOptions,
    maxPages = 100
  ): Promise<FactoryEvent[]> {
    const all: FactoryEvent[] = [];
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

  // ── Transaction Builders ──────────────────────────────────────────────────

  buildInitializeTx(
    sourcePublicKey: string,
    admin: string,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "initialize",
      [toAddressScVal(admin)],
      sourcePublicKey,
      options
    );
  }

  buildCreateCampaignTx(
    params: CreateCampaignParams,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    validateCreateCampaignParams(params);
    return this.client.buildContractCallTx(
      this.contractId,
      "create_campaign",
      [
        toAddressScVal(params.creator),
        toAddressScVal(params.token),
        toI128ScVal(params.goal),
        toU64ScVal(params.deadline),
        toBytesScVal(params.wasmHash),
        toI128ScVal(params.minContribution),
        toOptionScVal(params.platformConfig, toPlatformConfigScVal),
        toOptionScVal(params.bonusGoal, toI128ScVal),
        toOptionScVal(params.bonusGoalDescription, toStringScVal),
      ],
      params.creator,
      options
    );
  }

  buildSetCampaignStatusTx(
    admin: string,
    campaign: string,
    status: FactoryCampaignStatus,
    options?: TxBuildOptions
  ): Promise<BuiltTransaction> {
    return this.client.buildContractCallTx(
      this.contractId,
      "set_campaign_status",
      [toAddressScVal(admin), toAddressScVal(campaign), toUnitEnumScVal(status)],
      admin,
      options
    );
  }
}
