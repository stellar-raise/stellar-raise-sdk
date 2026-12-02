import { xdr } from "@stellar/stellar-sdk";
import type {
  BuiltTransaction,
  CreateCampaignParams,
  FactoryCampaignStatus,
  TxBuildOptions,
} from "../types";
import {
  toAddressScVal,
  toBytesScVal,
  toI128ScVal,
  toOptionScVal,
  toPlatformConfigScVal,
  toStringScVal,
  toSymbolScVal,
  toU32ScVal,
  toU64ScVal,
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

  campaignStatus(campaign: string): Promise<FactoryCampaignStatus> {
    return this.client.simulateRead<FactoryCampaignStatus>(
      this.contractId,
      "campaign_status",
      [toAddressScVal(campaign)]
    );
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
    const statusScVal = xdr.ScVal.scvVec([toSymbolScVal(status)]);
    return this.client.buildContractCallTx(
      this.contractId,
      "set_campaign_status",
      [toAddressScVal(admin), toAddressScVal(campaign), statusScVal],
      admin,
      options
    );
  }
}
