import { Contract, Keypair, nativeToScVal, rpc, xdr } from "@stellar/stellar-sdk";
import { describe, expect, it, vi } from "vitest";
import { CrowdfundClient } from "../src/client/crowdfund";
import { FactoryClient } from "../src/client/factory";
import { SorobanClient } from "../src/client/soroban";
import {
  decodeContractEvent,
  decodeCrowdfundEvent,
  decodeFactoryEvent,
} from "../src/events";
import {
  toAddressScVal,
  toBoolScVal,
  toBytesScVal,
  toI128ScVal,
  toStringScVal,
  toSymbolScVal,
  toU32ScVal,
  toU64ScVal,
  toUnitEnumScVal,
} from "../src/utils/scval";

const CONTRACT_ID = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";

function makeEvent(
  topics: xdr.ScVal[],
  value: xdr.ScVal,
  overrides: Partial<rpc.Api.EventResponse> = {}
): rpc.Api.EventResponse {
  return {
    id: "0000123-0000000001",
    type: "contract",
    ledger: 123,
    ledgerClosedAt: "2026-01-01T00:00:00Z",
    contractId: new Contract(CONTRACT_ID),
    topic: topics,
    value,
    transactionIndex: 0,
    operationIndex: 0,
    inSuccessfulContractCall: true,
    txHash: "abc123",
    ...overrides,
  };
}

describe("events", () => {
  const addr1 = Keypair.random().publicKey();
  const addr2 = Keypair.random().publicKey();
  const addr3 = Keypair.random().publicKey();

  it("decodes crowdfund lifecycle and governance events", () => {
    const initialized = decodeCrowdfundEvent(
      makeEvent(
        [toSymbolScVal("campaign"), toSymbolScVal("initialized")],
        xdr.ScVal.scvVec([
          toAddressScVal(addr1),
          toAddressScVal(addr2),
          toU32ScVal(7),
          toI128ScVal(1_000_000_000n),
          toU64ScVal(1_800_000_000),
          toI128ScVal(10_000_000n),
        ])
      )
    );
    expect(initialized).toMatchObject({
      contract: "crowdfund",
      type: "initialized",
      contractId: CONTRACT_ID,
      creator: addr1,
      token: addr2,
      tokenDecimals: 7,
      goal: 1_000_000_000n,
      deadline: 1_800_000_000n,
      minContribution: 10_000_000n,
    });

    const contributed = decodeCrowdfundEvent(
      makeEvent(
        [toStringScVal("crowdfund"), toStringScVal("contributed")],
        xdr.ScVal.scvVec([
          toAddressScVal(addr1),
          toI128ScVal(50_000_000n),
          toI128ScVal(250_000_000n),
        ])
      )
    );
    expect(contributed).toMatchObject({
      contract: "crowdfund",
      type: "contributed",
      backer: addr1,
      amount: 50_000_000n,
      totalRaised: 250_000_000n,
    });

    const withdrawn = decodeCrowdfundEvent(
      makeEvent(
        [toStringScVal("crowdfund"), toStringScVal("withdrawn")],
        xdr.ScVal.scvVec([
          toAddressScVal(addr1),
          toI128ScVal(950_000_000n),
          toI128ScVal(50_000_000n),
        ])
      )
    );
    expect(withdrawn).toMatchObject({
      type: "withdrawn",
      creator: addr1,
      amount: 950_000_000n,
      platformFee: 50_000_000n,
    });

    const cancelled = decodeCrowdfundEvent(
      makeEvent(
        [toStringScVal("crowdfund"), toStringScVal("cancelled")],
        xdr.ScVal.scvVoid()
      )
    );
    expect(cancelled).toMatchObject({ contract: "crowdfund", type: "cancelled" });

    const transferSkipped = decodeCrowdfundEvent(
      makeEvent(
        [toStringScVal("crowdfund"), toStringScVal("transfer_skipped")],
        xdr.ScVal.scvVec([
          toAddressScVal(addr1),
          toI128ScVal(100n),
          toSymbolScVal("refund"),
        ])
      )
    );
    expect(transferSkipped).toMatchObject({
      type: "transfer_skipped",
      participant: addr1,
      amount: 100n,
      context: "refund",
    });

    const nftBatch = decodeCrowdfundEvent(
      makeEvent(
        [toStringScVal("crowdfund"), toStringScVal("nft_batch_minted")],
        toU32ScVal(12)
      )
    );
    expect(nftBatch).toMatchObject({ type: "nft_batch_minted", mintedCount: 12 });

    const voteCast = decodeCrowdfundEvent(
      makeEvent(
        [toStringScVal("crowdfund"), toStringScVal("milestone_vote_cast")],
        xdr.ScVal.scvVec([
          toU32ScVal(1),
          toAddressScVal(addr1),
          toBoolScVal(true),
          toI128ScVal(100n),
          toI128ScVal(300n),
          toI128ScVal(50n),
        ])
      )
    );
    expect(voteCast).toMatchObject({
      type: "milestone_vote_cast",
      milestoneId: 1,
      voter: addr1,
      approve: true,
      weight: 100n,
      yesWeight: 300n,
      noWeight: 50n,
    });

    const kycConfigured = decodeCrowdfundEvent(
      makeEvent(
        [toStringScVal("crowdfund"), toStringScVal("kyc_gate_configured")],
        xdr.ScVal.scvVec([
          toAddressScVal(addr2),
          toI128ScVal(500_000_000n),
          toSymbolScVal("US"),
        ])
      )
    );
    expect(kycConfigured).toMatchObject({
      type: "kyc_gate_configured",
      verifier: addr2,
      threshold: 500_000_000n,
      jurisdiction: "US",
    });

    const kycToggled = decodeCrowdfundEvent(
      makeEvent(
        [toStringScVal("crowdfund"), toStringScVal("kyc_gate_toggled")],
        toBoolScVal(false)
      )
    );
    expect(kycToggled).toMatchObject({ type: "kyc_gate_toggled", enabled: false });

    const metadataUpdated = decodeCrowdfundEvent(
      makeEvent(
        [toStringScVal("crowdfund"), toStringScVal("metadata_updated")],
        xdr.ScVal.scvVec([
          toAddressScVal(addr1),
          xdr.ScVal.scvVec([toSymbolScVal("title"), toSymbolScVal("socials")]),
        ])
      )
    );
    expect(metadataUpdated).toMatchObject({
      type: "metadata_updated",
      creator: addr1,
      updatedFields: ["title", "socials"],
    });

    const currentHash = new Uint8Array(32).fill(1);
    const nextHash = new Uint8Array(32).fill(2);
    const upgraded = decodeCrowdfundEvent(
      makeEvent(
        [toStringScVal("crowdfund"), toStringScVal("upgrade")],
        xdr.ScVal.scvVec([
          toAddressScVal(addr3),
          toBytesScVal(currentHash),
          toBytesScVal(nextHash),
        ])
      )
    );
    expect(upgraded).toMatchObject({
      type: "upgrade",
      admin: addr3,
    });
    if (upgraded?.type === "upgrade") {
      expect(upgraded.currentWasmHash).toBeInstanceOf(Uint8Array);
      expect(Array.from(upgraded.currentWasmHash)).toEqual(Array.from(currentHash));
      expect(Array.from(upgraded.newWasmHash)).toEqual(Array.from(nextHash));
    }

    const keepAlive = decodeCrowdfundEvent(
      makeEvent(
        [toStringScVal("crowdfund"), toStringScVal("keep_alive")],
        xdr.ScVal.scvVoid()
      )
    );
    expect(keepAlive).toMatchObject({ contract: "crowdfund", type: "keep_alive" });
  });

  it("decodes factory events and rejects unknown or malformed events", () => {
    const created = decodeFactoryEvent(
      makeEvent(
        [toStringScVal("factory"), toStringScVal("campaign_created")],
        xdr.ScVal.scvVec([
          toAddressScVal(CONTRACT_ID),
          toAddressScVal(addr1),
          toAddressScVal(addr2),
          toI128ScVal(1_000n),
          toU64ScVal(1_900_000_000),
        ])
      )
    );
    expect(created).toMatchObject({
      contract: "factory",
      type: "campaign_created",
      campaign: CONTRACT_ID,
      creator: addr1,
      token: addr2,
      goal: 1_000n,
      deadline: 1_900_000_000n,
    });

    const statusChanged = decodeFactoryEvent(
      makeEvent(
        [toStringScVal("factory"), toStringScVal("campaign_status_changed")],
        xdr.ScVal.scvVec([
          toAddressScVal(CONTRACT_ID),
          toUnitEnumScVal("Flagged"),
        ])
      )
    );
    expect(statusChanged).toMatchObject({
      contract: "factory",
      type: "campaign_status_changed",
      campaign: CONTRACT_ID,
      status: "Flagged",
    });

    // Unknown topic
    expect(
      decodeContractEvent(
        makeEvent([toSymbolScVal("other"), toSymbolScVal("unknown")], xdr.ScVal.scvVoid())
      )
    ).toBeUndefined();

    // Too few topics
    expect(
      decodeContractEvent(makeEvent([toSymbolScVal("crowdfund")], xdr.ScVal.scvVoid()))
    ).toBeUndefined();

    // Malformed payload for contributed
    expect(
      decodeContractEvent(
        makeEvent(
          [toStringScVal("crowdfund"), toStringScVal("contributed")],
          nativeToScVal("bad")
        )
      )
    ).toBeUndefined();
  });

  it("queries and filters events via CrowdfundClient and FactoryClient", async () => {
    const client = new SorobanClient({ network: "testnet" });
    const getEventsSpy = vi.spyOn(client.server, "getEvents");

    const contributedRaw = makeEvent(
      [toStringScVal("crowdfund"), toStringScVal("contributed")],
      xdr.ScVal.scvVec([
        toAddressScVal(addr1),
        toI128ScVal(100n),
        toI128ScVal(100n),
      ])
    );
    const unknownRaw = makeEvent(
      [toSymbolScVal("unknown"), toSymbolScVal("noop")],
      xdr.ScVal.scvVoid()
    );

    getEventsSpy.mockResolvedValueOnce({
      events: [contributedRaw, unknownRaw],
      cursor: "cursor-2",
      latestLedger: 200,
      oldestLedger: 100,
      latestLedgerCloseTime: "2026-01-01T00:05:00Z",
      oldestLedgerCloseTime: "2026-01-01T00:00:00Z",
    });

    const crowdfund = new CrowdfundClient(CONTRACT_ID, client);
    const page1 = await crowdfund.getEvents({ startLedger: 100, limit: 10 });
    expect(page1.events).toHaveLength(1);
    expect(page1.events[0]?.type).toBe("contributed");
    expect(page1.cursor).toBe("cursor-2");
    expect(getEventsSpy).toHaveBeenCalledWith({
      filters: [{ type: "contract", contractIds: [CONTRACT_ID] }],
      startLedger: 100,
      limit: 10,
    });

    const statusChangedRaw = makeEvent(
      [toStringScVal("factory"), toStringScVal("campaign_status_changed")],
      xdr.ScVal.scvVec([toAddressScVal(CONTRACT_ID), toUnitEnumScVal("Active")])
    );
    getEventsSpy.mockResolvedValueOnce({
      events: [statusChangedRaw, contributedRaw],
      cursor: "cursor-3",
      latestLedger: 205,
      oldestLedger: 100,
      latestLedgerCloseTime: "2026-01-01T00:06:00Z",
      oldestLedgerCloseTime: "2026-01-01T00:00:00Z",
    });

    const factory = new FactoryClient(CONTRACT_ID, client);
    const page2 = await factory.getEvents({ cursor: "cursor-2" });
    expect(page2.events).toHaveLength(1);
    expect(page2.events[0]?.type).toBe("campaign_status_changed");
    expect(getEventsSpy).toHaveBeenLastCalledWith({
      filters: [{ type: "contract", contractIds: [CONTRACT_ID] }],
      cursor: "cursor-2",
    });
  });

  it("decodes crowdfund rollback event", () => {
    const admin = Keypair.random().publicKey();
    const restoredHash = new Uint8Array(32).fill(0xab);
    const rollbackRaw = makeEvent(
      [toStringScVal("crowdfund"), toStringScVal("rollback")],
      xdr.ScVal.scvVec([toAddressScVal(admin), xdr.ScVal.scvBytes(Buffer.from(restoredHash))])
    );
    const decoded = decodeCrowdfundEvent(rollbackRaw);
    expect(decoded).toMatchObject({
      contract: "crowdfund",
      type: "rollback",
      admin,
    });
    if (decoded?.type === "rollback") {
      expect(decoded.restoredHash).toEqual(restoredHash);
    }
  });
});
