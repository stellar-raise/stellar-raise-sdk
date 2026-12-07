import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk";
import type { SignerFn } from "../types";

/**
 * Creates a `SignerFn` backed by a Stellar `Keypair` or secret seed (`S...`).
 * Useful for server-side scripts, bots, and automated tests.
 */
export function createKeypairSigner(keypairOrSecret: Keypair | string): SignerFn {
  const keypair =
    typeof keypairOrSecret === "string"
      ? Keypair.fromSecret(keypairOrSecret)
      : keypairOrSecret;

  return async (xdr, { networkPassphrase }) => {
    const tx = TransactionBuilder.fromXDR(xdr, networkPassphrase);
    tx.sign(keypair);
    return tx.toXDR();
  };
}
