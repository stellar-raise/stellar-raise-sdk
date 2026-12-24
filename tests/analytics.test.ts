import { describe, expect, it } from "vitest";
import type { CrowdfundEvent } from "../src/events";
import { aggregateCampaignAnalytics } from "../src/utils/analytics";

const baseMeta = {
  transactionIndex: 0,
  operationIndex: 0,
};

describe("aggregateCampaignAnalytics", () => {
  it("aggregates contributions, unique backers, daily buckets, and lifecycle flags", () => {
    const events: CrowdfundEvent[] = [
      {
        ...baseMeta,
        contract: "crowdfund",
        type: "contributed",
        id: "1",
        ledger: 100,
        ledgerClosedAt: "2026-12-20T10:00:00Z",
        txHash: "tx1",
        backer: "G1",
        amount: 50_000_000n,
        totalRaised: 50_000_000n,
      },
      {
        ...baseMeta,
        contract: "crowdfund",
        type: "contributed",
        id: "2",
        ledger: 101,
        ledgerClosedAt: "2026-12-20T12:00:00Z",
        txHash: "tx2",
        backer: "G2",
        amount: 100_000_000n,
        totalRaised: 150_000_000n,
      },
      {
        ...baseMeta,
        contract: "crowdfund",
        type: "contributed",
        id: "3",
        ledger: 105,
        ledgerClosedAt: "2026-12-21T08:00:00Z",
        txHash: "tx3",
        backer: "G1",
        amount: 25_000_000n,
        totalRaised: 175_000_000n,
      },
      {
        ...baseMeta,
        contract: "crowdfund",
        type: "goal_reached",
        id: "4",
        ledger: 105,
        ledgerClosedAt: "2026-12-21T08:00:00Z",
        txHash: "tx3",
        totalRaised: 175_000_000n,
        goal: 150_000_000n,
      },
      {
        ...baseMeta,
        contract: "crowdfund",
        type: "fee_transferred",
        id: "5",
        ledger: 110,
        ledgerClosedAt: "2026-12-22T09:00:00Z",
        txHash: "tx4",
        platform: "GPLAT",
        fee: 4_375_000n,
      },
      {
        ...baseMeta,
        contract: "crowdfund",
        type: "withdrawn",
        id: "6",
        ledger: 110,
        ledgerClosedAt: "2026-12-22T09:00:00Z",
        txHash: "tx4",
        creator: "GCREATOR",
        amount: 170_625_000n,
        platformFee: 4_375_000n,
      },
    ];

    const summary = aggregateCampaignAnalytics(events);
    expect(summary.totalContributed).toBe(175_000_000n);
    expect(summary.contributionCount).toBe(3);
    expect(summary.uniqueBackers).toEqual(["G1", "G2"]);
    expect(summary.goalReached).toBe(true);
    expect(summary.cancelled).toBe(false);
    expect(summary.totalFeesTransferred).toBe(4_375_000n);
    expect(summary.totalWithdrawn).toBe(170_625_000n);
    expect(summary.dailyContributions).toEqual([
      { date: "2026-12-20", amount: 150_000_000n, count: 2 },
      { date: "2026-12-21", amount: 25_000_000n, count: 1 },
    ]);
  });
});
