import { Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it, vi } from "vitest";
import { CrowdfundClient } from "../src/client/crowdfund";
import { SorobanClient } from "../src/client/soroban";

function createMockSorobanClient() {
  const client = new SorobanClient({ network: "testnet" });
  const simulateRead = vi
    .spyOn(client, "simulateRead")
    .mockResolvedValue("Active" as never);
  const buildContractCallTx = vi
    .spyOn(client, "buildContractCallTx")
    .mockResolvedValue({
      xdr: "MOCK_XDR",
      networkPassphrase: client.networkPassphrase,
    });
  return { client, simulateRead, buildContractCallTx };
}

describe("CrowdfundClient", () => {
  const contractId = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
  const user = Keypair.random().publicKey();
  const token = Keypair.random().publicKey();

  it("delegates read methods to simulateRead", async () => {
    const { client, simulateRead } = createMockSorobanClient();
    const crowdfund = new CrowdfundClient(contractId, client);

    await crowdfund.status();
    expect(simulateRead).toHaveBeenCalledWith(contractId, "status");

    await crowdfund.contribution(user);
    expect(simulateRead).toHaveBeenCalledWith(
      contractId,
      "contribution",
      expect.any(Array)
    );

    await crowdfund.kycGatePreview(user, 1000n);
    expect(simulateRead).toHaveBeenCalledWith(
      contractId,
      "kyc_gate_preview",
      expect.any(Array)
    );
  });

  it("builds lifecycle, milestone, and KYC transactions", async () => {
    const { client, buildContractCallTx } = createMockSorobanClient();
    const crowdfund = new CrowdfundClient(contractId, client);

    const contributeTx = await crowdfund.buildContributeTx(user, 50_000_000n);
    expect(contributeTx.xdr).toBe("MOCK_XDR");
    expect(buildContractCallTx).toHaveBeenCalledWith(
      contractId,
      "contribute",
      expect.any(Array),
      user,
      undefined
    );

    await crowdfund.buildInitializeTx(user, {
      admin: user,
      creator: user,
      token,
      goal: 1_000_000n,
      deadline: 1_800_000_000,
      minContribution: 10_000n,
      tokenDecimals: 7,
    });
    expect(buildContractCallTx).toHaveBeenLastCalledWith(
      contractId,
      "initialize",
      expect.arrayContaining([expect.anything()]),
      user,
      undefined
    );

    await crowdfund.buildProposeMilestonesTx(
      user,
      [{ description: "Phase 1", amount: 500_000n }],
      86_400
    );
    expect(buildContractCallTx).toHaveBeenLastCalledWith(
      contractId,
      "propose_milestones",
      expect.any(Array),
      user,
      undefined
    );

    await crowdfund.buildConfigureKycGateTx(user, {
      verifier: token,
      threshold: 10_000_000n,
      enabled: true,
      jurisdiction: "US",
    });
    expect(buildContractCallTx).toHaveBeenLastCalledWith(
      contractId,
      "configure_kyc_gate",
      expect.any(Array),
      user,
      undefined
    );
  });
});
