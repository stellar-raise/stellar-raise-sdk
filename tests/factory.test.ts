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
});
