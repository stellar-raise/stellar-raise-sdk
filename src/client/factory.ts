import {
  type DecodedEventsPage,
  type FactoryEvent,
  type GetContractEventsOptions,
  decodeFactoryEvent,
} from "../events";
import type {
  BuiltTransaction,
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
import { SorobanClient, type SorobanClientConfig } from "./soroban";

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
    const all: string[] = [];
    for (let offset = 0; ; offset += pageSize) {
      const page = await this.campaignsPage(offset, pageSize);
      all.push(...page);
      if (page.length < pageSize) break;
    }
    return all;
  }

  async getAllActiveCampaigns(pageSize = 50): Promise<string[]> {
    const all: string[] = [];
    for (let offset = 0; ; offset += pageSize) {
      const page = await this.activeCampaignsPage(offset, pageSize);
      all.push(...page);
      if (page.length < pageSize) break;
    }
    return all;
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
