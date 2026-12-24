import { Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it, vi } from "vitest";
import { FactoryClient } from "../src/client/factory";
import { SorobanClient } from "../src/client/soroban";
import { decodeScVal } from "../src/utils/scval";

describe("FactoryClient", () => {
  const factoryId = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
  const admin = Keypair.random().publicKey();
  const creator = Keypair.random().publicKey();
  const token = Keypair.random().publicKey();
  const campaign = Keypair.random().publicKey();

  it("queries paginated campaigns and builds create_campaign & set_campaign_status txs", async () => {
    const client = new SorobanClient({ network: "testnet" });
    const simulateRead = vi.spyOn(client, "simulateRead");
    const buildContractCallTx = vi
      .spyOn(client, "buildContractCallTx")
      .mockResolvedValue({
        xdr: "FACTORY_TX_XDR",
        networkPassphrase: client.networkPassphrase,
      });

    const factory = new FactoryClient(factoryId, client);

    simulateRead.mockResolvedValueOnce(["Flagged"] as never);
    await expect(factory.campaignStatus(campaign)).resolves.toBe("Flagged");

    simulateRead
      .mockResolvedValueOnce(["C1", "C2"] as never)
      .mockResolvedValueOnce(["C3"] as never);
    await expect(factory.getAllCampaigns(2)).resolves.toEqual([
      "C1",
      "C2",
      "C3",
    ]);

    simulateRead
      .mockResolvedValueOnce(["A1", "A2"] as never)
      .mockResolvedValueOnce([] as never);
    await expect(factory.getAllActiveCampaigns(2)).resolves.toEqual([
      "A1",
      "A2",
    ]);

    const tx = await factory.buildCreateCampaignTx({
      creator,
      token,
      goal: 1_000_000_000n,
      deadline: 1_800_000_000,
      wasmHash: "ab".repeat(32),
      minContribution: 10_000_000n,
    });
    expect(tx.xdr).toBe("FACTORY_TX_XDR");
    expect(buildContractCallTx).toHaveBeenCalledWith(
      factoryId,
      "create_campaign",
      expect.any(Array),
      creator,
      undefined
    );

    await factory.buildSetCampaignStatusTx(admin, campaign, "Flagged");
    const lastCall = buildContractCallTx.mock.calls.at(-1)!;
    expect(lastCall[1]).toBe("set_campaign_status");
    expect(lastCall[2]).toHaveLength(3);
    expect(lastCall[2].map((v) => decodeScVal(v))).toEqual([
      admin,
      campaign,
      ["Flagged"],
    ]);
    expect(lastCall[3]).toBe(admin);
  });

  it("validates pageSize/concurrency and fetches campaign summaries with bounded concurrency", async () => {
    const client = new SorobanClient({ network: "testnet" });
    const factory = new FactoryClient(factoryId, client);

    await expect(factory.getAllCampaigns(0)).rejects.toThrow(RangeError);
    await expect(factory.getAllActiveCampaigns(-5)).rejects.toThrow(RangeError);
    await expect(
      factory.getCampaignSummaries({ concurrency: 0 })
    ).rejects.toThrow(RangeError);

    const crowdfund = factory.getCampaignClient("C1");
    expect(crowdfund.contractId).toBe("C1");
    expect(crowdfund.client).toBe(client);

    vi.spyOn(factory, "getAllActiveCampaigns").mockResolvedValue([
      "C1",
      "C2",
      "C3",
    ]);
    const getAllSpy = vi
      .spyOn(factory, "getAllCampaigns")
      .mockResolvedValue(["C1", "C2", "C3", "C4"]);

    let inFlight = 0;
    let maxInFlight = 0;
    vi.spyOn(factory, "getCampaignClient").mockImplementation((id) => {
      return {
        getCampaignSummary: async () => {
          inFlight++;
          maxInFlight = Math.max(maxInFlight, inFlight);
          await new Promise((r) => setTimeout(r, 5));
          inFlight--;
          return {
            title: `Title ${id}`,
            description: `Desc ${id}`,
            status: "Active" as const,
            stats: {
              total_raised: 100n,
              goal: 1000n,
              progress_bps: 1000,
              contributor_count: 1,
              average_contribution: 100n,
              largest_contribution: 100n,
            },
            deadline: 1_800_000_000n,
            token,
            creator,
            minContribution: 10n,
          };
        },
      } as never;
    });

    const activeSummaries = await factory.getCampaignSummaries({
      concurrency: 2,
    });
    expect(maxInFlight).toBeLessThanOrEqual(2);
    expect(activeSummaries.map((s) => s.contractId)).toEqual(["C1", "C2", "C3"]);
    expect(activeSummaries[1]?.title).toBe("Title C2");

    const allSummaries = await factory.getCampaignSummaries({
      activeOnly: false,
      pageSize: 10,
      concurrency: 2,
    });
    expect(getAllSpy).toHaveBeenCalledWith(10);
    expect(allSummaries.map((s) => s.contractId)).toEqual([
      "C1",
      "C2",
      "C3",
      "C4",
    ]);
  });

  it("supports settled mode in getCampaignSummaries to skip failing campaigns", async () => {
    const client = new SorobanClient({ network: "testnet" });
    const factory = new FactoryClient("CFACTORY", client);
    vi.spyOn(factory, "getAllActiveCampaigns").mockResolvedValue(["C1", "C2", "C3"]);

    vi.spyOn(factory, "getCampaignClient").mockImplementation((contractId) => {
      return {
        async getCampaignSummary() {
          if (contractId === "C2") {
            throw new Error("RPC timeout");
          }
          return {
            status: "Active",
            totalRaised: 100n,
            goal: 1000n,
            deadline: 1700000000n,
            progressBps: 1000,
            title: `Title ${contractId}`,
            token: "CTOKEN",
            creator: "GCREATOR",
            minContribution: 10n,
          };
        },
      } as never;
    });

    const settled = await factory.getCampaignSummaries({ settled: true });
    expect(settled.map((s) => s.contractId)).toEqual(["C1", "C3"]);
  });
});
