import { Keypair, xdr } from "@stellar/stellar-sdk";
import { describe, expect, it, vi } from "vitest";
import { CrowdfundClient } from "../src/client/crowdfund";
import { SorobanClient } from "../src/client/soroban";
import { decodeScVal } from "../src/utils/scval";

function createMockSorobanClient() {
  const client = new SorobanClient({ network: "testnet" });
  const simulateRead = vi.spyOn(client, "simulateRead");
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

  it("normalizes unit enums, null options, and delegates new getters", async () => {
    const { client, simulateRead } = createMockSorobanClient();
    const crowdfund = new CrowdfundClient(contractId, client);

    simulateRead.mockResolvedValueOnce(["Active"] as never);
    await expect(crowdfund.status()).resolves.toBe("Active");

    simulateRead.mockResolvedValueOnce(null as never);
    await expect(crowdfund.nftContract()).resolves.toBeUndefined();

    simulateRead.mockResolvedValueOnce(null as never);
    await expect(crowdfund.bonusGoal()).resolves.toBeUndefined();

    simulateRead.mockResolvedValueOnce(null as never);
    await expect(crowdfund.bonusGoalDescription()).resolves.toBeUndefined();

    simulateRead.mockResolvedValueOnce(null as never);
    await expect(crowdfund.milestone(0)).resolves.toBeUndefined();

    simulateRead.mockResolvedValueOnce([
      {
        id: 0,
        description: "Phase 1",
        amount: 500n,
        status: ["Approved"],
        yes_weight: 500n,
        no_weight: 0n,
        voting_deadline: 1_800_000_000n,
      },
    ] as never);
    const ms = await crowdfund.milestones();
    expect(ms[0]!.status).toBe("Approved");

    simulateRead.mockResolvedValueOnce(user as never);
    await expect(crowdfund.creator()).resolves.toBe(user);
    expect(simulateRead).toHaveBeenLastCalledWith(contractId, "creator");

    simulateRead.mockResolvedValueOnce(user as never);
    await expect(crowdfund.admin()).resolves.toBe(user);
    expect(simulateRead).toHaveBeenLastCalledWith(contractId, "admin");

    simulateRead.mockResolvedValueOnce(null as never);
    await expect(crowdfund.platformConfig()).resolves.toBeUndefined();

    simulateRead.mockResolvedValueOnce(7 as never);
    await expect(crowdfund.tokenDecimals()).resolves.toBe(7);

    simulateRead.mockResolvedValueOnce(1000n as never);
    await expect(crowdfund.pledgeAmount(user)).resolves.toBe(1000n);

    simulateRead.mockResolvedValueOnce(2000n as never);
    await expect(crowdfund.totalPledged()).resolves.toBe(2000n);

    simulateRead.mockResolvedValueOnce([5000n, 10000n] as never);
    await expect(crowdfund.stretchGoals()).resolves.toEqual([5000n, 10000n]);
  });

  it("builds exact argument order and ScVal types for all fixed builders", async () => {
    const { client, buildContractCallTx } = createMockSorobanClient();
    const crowdfund = new CrowdfundClient(contractId, client);

    await crowdfund.buildSetNftContractTx(user, token);
    let call = buildContractCallTx.mock.calls.at(-1)!;
    expect(call[1]).toBe("set_nft_contract");
    expect(call[2]).toHaveLength(2);
    expect(call[2].map((v) => decodeScVal(v))).toEqual([user, token]);
    expect(call[3]).toBe(user);

    const newHash = "ab".repeat(32);
    const curHash = "cd".repeat(32);
    await crowdfund.buildUpgradeTx(user, newHash, curHash);
    call = buildContractCallTx.mock.calls.at(-1)!;
    expect(call[1]).toBe("upgrade");
    expect(call[2]).toHaveLength(2);
    expect(
      call[2].map((v) => Buffer.from(decodeScVal<Buffer>(v)).toString("hex"))
    ).toEqual([newHash, curHash]);
    expect(call[3]).toBe(user);

    await crowdfund.buildUpdateMetadataTx(user, {
      title: "New Title",
      socials: undefined,
    });
    call = buildContractCallTx.mock.calls.at(-1)!;
    expect(call[1]).toBe("update_metadata");
    expect(call[2]).toHaveLength(4);
    expect(decodeScVal(call[2][0]!)).toBe(user);
    expect(decodeScVal(call[2][1]!)).toBe("New Title");
    expect(call[2][2]!.switch()).toBe(xdr.ScValType.scvVoid());
    expect(call[2][3]!.switch()).toBe(xdr.ScValType.scvVoid());

    await crowdfund.buildProposeMilestonesTx(user, [
      { description: "Phase 1", amount: 500_000n },
    ]);
    call = buildContractCallTx.mock.calls.at(-1)!;
    expect(call[1]).toBe("propose_milestones");
    expect(call[2]).toHaveLength(2);
    expect(decodeScVal(call[2][0]!)).toBe(user);
    expect(decodeScVal(call[2][1]!)).toEqual([
      { description: "Phase 1", amount: 500_000n },
    ]);

    await crowdfund.buildVoteMilestoneTx(user, 2, true);
    call = buildContractCallTx.mock.calls.at(-1)!;
    expect(call[1]).toBe("vote_milestone");
    expect(call[2].map((v) => decodeScVal(v))).toEqual([user, 2, true]);

    await crowdfund.buildReleaseMilestoneTx(user, 2);
    call = buildContractCallTx.mock.calls.at(-1)!;
    expect(call[1]).toBe("release_milestone");
    expect(call[2].map((v) => decodeScVal(v))).toEqual([user, 2]);

    await crowdfund.buildClaimMilestoneRefundTx(user, 3);
    call = buildContractCallTx.mock.calls.at(-1)!;
    expect(call[1]).toBe("claim_milestone_refund");
    expect(call[2].map((v) => decodeScVal(v))).toEqual([user, 3]);

    await crowdfund.buildConfigureKycGateTx(user, {
      verifier: token,
      threshold: 10_000_000n,
      jurisdiction: "US",
    });
    call = buildContractCallTx.mock.calls.at(-1)!;
    expect(call[1]).toBe("configure_kyc_gate");
    expect(call[2].map((v) => decodeScVal(v))).toEqual([
      user,
      token,
      10_000_000n,
      "US",
    ]);

    await crowdfund.buildSetKycGateEnabledTx(user, false);
    call = buildContractCallTx.mock.calls.at(-1)!;
    expect(call[1]).toBe("set_kyc_gate_enabled");
    expect(call[2].map((v) => decodeScVal(v))).toEqual([user, false]);
  });

  it("getCampaignSummary aggregates core campaign reads", async () => {
    const { client, simulateRead } = createMockSorobanClient();
    const crowdfund = new CrowdfundClient(contractId, client);
    const stats = {
      total_raised: 500n,
      goal: 1000n,
      progress_bps: 5000,
      contributor_count: 2,
      average_contribution: 250n,
      largest_contribution: 300n,
    };

    simulateRead
      .mockResolvedValueOnce("Title" as never)
      .mockResolvedValueOnce("Desc" as never)
      .mockResolvedValueOnce(["Active"] as never)
      .mockResolvedValueOnce(stats as never)
      .mockResolvedValueOnce(1_800_000_000n as never)
      .mockResolvedValueOnce(token as never)
      .mockResolvedValueOnce(user as never)
      .mockResolvedValueOnce(10n as never);

    const summary = await crowdfund.getCampaignSummary();
    expect(summary).toEqual({
      title: "Title",
      description: "Desc",
      status: "Active",
      stats,
      deadline: 1_800_000_000n,
      token,
      creator: user,
      minContribution: 10n,
    });
  });

  it("validates roadmap, stretch goal, kyc gate, and builds claim_nft tx", async () => {
    const client = new SorobanClient({ network: "testnet" });
    const buildTx = vi.spyOn(client, "buildContractCallTx").mockResolvedValue({
      xdr: "AAAA",
      networkPassphrase: client.networkPassphrase,
    });
    const crowdfund = new CrowdfundClient(
      "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM",
      client
    );
    const user = Keypair.random().publicKey();

    expect(() => crowdfund.buildAddRoadmapItemTx(user, 0, "Launch")).toThrow(RangeError);
    expect(() => crowdfund.buildAddRoadmapItemTx(user, 100, "   ")).toThrow(RangeError);
    expect(() => crowdfund.buildAddStretchGoalTx(user, 0)).toThrow();
    expect(() =>
      crowdfund.buildConfigureKycGateTx(user, {
        verifier: user,
        threshold: -1n,
        jurisdiction: "US",
      })
    ).toThrow(RangeError);
    expect(() =>
      crowdfund.buildConfigureKycGateTx(user, {
        verifier: user,
        threshold: 100n,
        jurisdiction: " ",
      })
    ).toThrow(RangeError);

    await crowdfund.buildClaimNftTx(user);
    expect(buildTx).toHaveBeenLastCalledWith(
      "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM",
      "claim_nft",
      expect.any(Array),
      user,
      undefined
    );
  });
});
