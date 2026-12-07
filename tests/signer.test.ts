import {
  Account,
  Asset,
  Keypair,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { NETWORK_PRESETS } from "../src/constants";
import { createKeypairSigner } from "../src/utils/signer";

describe("createKeypairSigner", () => {
  it("signs a transaction XDR with a Keypair instance or secret seed", async () => {
    const keypair = Keypair.random();
    const networkPassphrase = NETWORK_PRESETS.testnet.networkPassphrase;
    const tx = new TransactionBuilder(new Account(keypair.publicKey(), "1"), {
      fee: "100",
      networkPassphrase,
    })
      .addOperation(
        Operation.payment({
          destination: Keypair.random().publicKey(),
          asset: Asset.native(),
          amount: "1",
        })
      )
      .setTimeout(30)
      .build();

    const unsignedXdr = tx.toXDR();

    const signerFromKeypair = createKeypairSigner(keypair);
    const signedXdr1 = await signerFromKeypair(unsignedXdr, {
      networkPassphrase,
    });
    const parsed1 = TransactionBuilder.fromXDR(signedXdr1, networkPassphrase);
    expect(parsed1.signatures).toHaveLength(1);
    expect(keypair.verify(parsed1.hash(), parsed1.signatures[0]!.signature())).toBe(
      true
    );

    const signerFromSecret = createKeypairSigner(keypair.secret());
    const signedXdr2 = await signerFromSecret(unsignedXdr, {
      networkPassphrase,
    });
    const parsed2 = TransactionBuilder.fromXDR(signedXdr2, networkPassphrase);
    expect(parsed2.signatures).toHaveLength(1);
    expect(keypair.verify(parsed2.hash(), parsed2.signatures[0]!.signature())).toBe(
      true
    );
  });
});
