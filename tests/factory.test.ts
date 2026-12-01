import { Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it, vi } from "vitest";
import { FactoryClient } from "../src/client/factory";
import { SorobanClient } from "../src/client/soroban";

describe("FactoryClient", () => {
  const factoryId = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
  const creator = Keypair.random().publicKey();
  const token = Keypair.random().publicKey();

  it("queries paginated campaigns and builds create_campaign tx", async () => {
    const client = new SorobanClient({ network: "testnet" });
    const simulateRead = vi
      .spyOn(client, "simulateRead")
      .mockResolvedValue([] as never);
    const buildContractCallTx = vi
      .spyOn(client, "buildContractCallTx")
      .mockResolvedValue({
        xdr: "FACTORY_TX_XDR",
        networkPassphrase: client.networkPassphrase,
      });

    const factory = new FactoryClient(factoryId, client);

    await factory.activeCampaignsPage(0, 10);
    expect(simulateRead).toHaveBeenCalledWith(
      factoryId,
      "active_campaigns_page",
      expect.any(Array)
    );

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
  });
});
