# Stellar Raise SDK (`@stellar-raise/sdk`)

![Stellar](https://img.shields.io/badge/Stellar-Soroban-7D00FF?style=flat-square&logo=stellar)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript)
![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)

Framework-agnostic TypeScript SDK for interacting with the **Stellar Raise** Soroban smart contracts (`crowdfund` and `factory`) from web apps, Node.js backends, indexers, bots, and CLIs.

> **Companion Repositories:**
> - Smart Contracts: [`stellar-raise/stellar-raise-contracts`](https://github.com/stellar-raise/stellar-raise-contracts)
> - Frontend Web App: [`stellar-raise/Stellar-raise--frontend`](https://github.com/stellar-raise/Stellar-raise--frontend)

---

## Features

- **Framework-Agnostic & Signer-Agnostic:** Built solely on `@stellar/stellar-sdk` with zero React/Next.js dependencies. Transaction builders return unsigned XDR + network passphrase so any wallet (Freighter, mobile wallets, or server `Keypair`) can sign.
- **Typed `CrowdfundClient`:** Full coverage for campaign reads, contributions, pledges, withdrawals, pull-based refunds, milestone governance, KYC gate configuration, metadata/roadmap updates, contract upgrades, and typed event queries.
- **Typed `FactoryClient`:** Paginated campaign discovery (`campaignsPage`, `activeCampaignsPage`, `getAllCampaigns`, `getAllActiveCampaigns`, `getCampaignSummaries`), campaign creation (`buildCreateCampaignTx`), moderation status management, and typed event queries.
- **Typed Event Decoding:** Discriminated unions `CrowdfundEvent` and `FactoryEvent` with `decodeContractEvent()`, `decodeCrowdfundEvent()`, and `decodeFactoryEvent()`.
- **Validation & Signer Utilities:** Client-side parameter validators (`validateCreateCampaignParams`, `validateInitializeParams`, `validateMilestoneSchedule`, `validateUpdateMetadataParams`), `ValidationError`, and `createKeypairSigner()`.
- **Typed Error Parsing:** `ContractErrorCode` enum matching all 33 on-chain `ContractError` variants, human-readable messages, `parseContractErrorCode()`, `isContractError()`, and `formatStellarRaiseError()`.
- **Utilities:** ScVal encoding/decoding helpers and token decimal / basis-point / platform-fee formatting (`toTokenUnits`, `fromTokenUnits`, `bpsToPercent`, `calculateProgressBps`, `calculatePlatformFee`).

---

## Installation

```bash
npm install @stellar-raise/sdk @stellar/stellar-sdk
```

> `@stellar/stellar-sdk` (`^14.0.0 || ^15.0.0 || ^16.0.0`) is a peer dependency.

---

## Quick Start

### 1. Query a Campaign (Read-Only)

```ts
import { CrowdfundClient, fromTokenUnits } from "@stellar-raise/sdk";

const crowdfund = new CrowdfundClient("C...", { network: "testnet" });

const stats = await crowdfund.getStats();
console.log("Raised:", fromTokenUnits(stats.total_raised));
console.log("Goal:", fromTokenUnits(stats.goal));
console.log("Progress (bps):", stats.progress_bps);
```

### 2. Build, Sign & Submit with Freighter (Browser)

```ts
import freighter from "@stellar/freighter-api";
import { CrowdfundClient, toTokenUnits } from "@stellar-raise/sdk";

const crowdfund = new CrowdfundClient("C...", { network: "testnet" });
const { address } = await freighter.getAddress();

const builtTx = await crowdfund.buildContributeTx(address, toTokenUnits("25"));

const result = await crowdfund.client.signAndSubmit(
  builtTx,
  async (xdr, { networkPassphrase }) => {
    const signed = await freighter.signTransaction(xdr, { networkPassphrase });
    return signed.signedTxXdr;
  }
);
```

### 3. Sign & Submit with a Keypair (Node.js / Scripts)

```ts
import { Keypair } from "@stellar/stellar-sdk";
import {
  FactoryClient,
  createKeypairSigner,
  toTokenUnits,
  validateCreateCampaignParams,
} from "@stellar-raise/sdk";

const keypair = Keypair.fromSecret(process.env.CREATOR_SECRET!);
const factory = new FactoryClient("C_FACTORY...", { network: "testnet" });

const params = {
  creator: keypair.publicKey(),
  token: "C_TOKEN...",
  goal: toTokenUnits("1000"),
  deadline: Math.floor(Date.now() / 1000) + 86_400 * 30,
  wasmHash: process.env.CROWDFUND_WASM_HASH!,
  minContribution: toTokenUnits("5"),
};
validateCreateCampaignParams(params);

const builtTx = await factory.buildCreateCampaignTx(params);
await factory.client.signAndSubmit(builtTx, createKeypairSigner(keypair));
```

### 4. Query & Decode Contract Events

```ts
import { CrowdfundClient, FactoryClient } from "@stellar-raise/sdk";

const crowdfund = new CrowdfundClient("C_CAMPAIGN...", { network: "testnet" });
const { events, cursor } = await crowdfund.getEvents({
  startLedger: 1_000_000,
  limit: 50,
});

for (const event of events) {
  if (event.type === "contributed") {
    console.log(event.backer, event.amount, event.totalRaised);
  }
}

const factory = new FactoryClient("C_FACTORY...", { network: "testnet" });
const factoryPage = await factory.getEvents({ cursor });
```

---

## API Reference

### `SorobanClient`

- `new SorobanClient({ network?, rpcUrl?, networkPassphrase?, defaultFee?, defaultTimeoutSeconds? })`
- `simulateRead(contractId, method, args?, sourcePublicKey?)`
- `buildContractCallTx(contractId, method, args, sourcePublicKey, options?)`
- `submitSignedTx(signedXdr, pollIntervalMs?, maxAttempts?)`
- `signAndSubmit(builtTx, signFn, options?)`
- `getContractEvents(contractId, options)`
- `decodeTransactionReturnValue(txResponse)`

### `CrowdfundClient`

- **Reads:** `status`, `totalRaised`, `goal`, `deadline`, `contribution`, `contributors`, `minContribution`, `getStats`, `title`, `description`, `socials`, `token`, `nftContract`, `creator`, `admin`, `platformConfig`, `tokenDecimals`, `pledgeAmount`, `totalPledged`, `stretchGoals`, `getCampaignSummary`, `version`, `bonusGoal`, `bonusGoalDescription`, `bonusGoalReached`, `bonusGoalProgressBps`, `roadmap`, `currentMilestone`, `milestones`, `milestone`, `milestoneBasis`, `hasVotedMilestone`, `hasClaimedMilestoneRefund`, `kycGateConfig`, `kycGatePreview`, `getEvents`.
- **Transaction Builders:** `buildInitializeTx`, `buildContributeTx`, `buildPledgeTx`, `buildCollectPledgesTx`, `buildWithdrawTx`, `buildRefundTx`, `buildRefundSingleTx`, `buildCancelTx`, `buildKeepAliveTx`, `buildUpdateMetadataTx`, `buildAddRoadmapItemTx`, `buildAddStretchGoalTx`, `buildSetNftContractTx`, `buildUpgradeTx`, `buildRollbackUpgradeTx`, `buildProposeMilestonesTx`, `buildVoteMilestoneTx`, `buildFinalizeMilestoneVoteTx`, `buildReleaseMilestoneTx`, `buildClaimMilestoneRefundTx`, `buildConfigureKycGateTx`, `buildSetKycGateEnabledTx`.

### `FactoryClient`

- **Reads:** `admin`, `campaigns`, `campaignCount`, `campaignsPage(offset, limit)`, `activeCampaignsPage(offset, limit)`, `campaignStatus(campaign)`, `getAllCampaigns(pageSize?)`, `getAllActiveCampaigns(pageSize?)`, `getCampaignClient(campaignId)`, `getCampaignSummaries(options?)`, `getEvents(options)`.
- **Transaction Builders:** `buildInitializeTx`, `buildCreateCampaignTx`, `buildSetCampaignStatusTx`.

### Validation, Fees & Error Handling

```ts
import {
  ContractErrorCode,
  ValidationError,
  calculatePlatformFee,
  formatStellarRaiseError,
  isContractError,
  validateMilestoneSchedule,
} from "@stellar-raise/sdk";

try {
  validateMilestoneSchedule([{ description: "Phase 1", amount: 500n }], 500n);
  const { fee, creatorPayout } = calculatePlatformFee(1_000_000n, 250);
  await crowdfund.client.signAndSubmit(builtTx, sign);
} catch (err) {
  if (err instanceof ValidationError) {
    console.error("Invalid field:", err.field, err.message);
  } else if (isContractError(err, ContractErrorCode.KycRequired)) {
    // Prompt user to complete KYC verification
  } else {
    console.error(formatStellarRaiseError(err));
  }
}
```

---

## Development

```bash
npm install
npm run typecheck
npm test
npm run build
```

---

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for development setup and commit conventions.

## License

MIT — see [LICENSE](./LICENSE).
