import {
  Account,
  Contract,
  Keypair,
  StrKey,
  TransactionBuilder,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import {
  DEFAULT_TX_FEE,
  DEFAULT_TX_TIMEOUT_SECONDS,
  NETWORK_PRESETS,
  type NetworkConfig,
  type NetworkName,
} from "../constants";
import {
  CONTRACT_ERROR_MESSAGES,
  ContractInvocationError,
  SimulationError,
  ValidationError,
  parseContractErrorCode,
} from "../errors";
import type { GetContractEventsOptions } from "../events";
import type { BuiltTransaction, SignerFn, TxBuildOptions } from "../types";

export interface SorobanClientConfig {
  network?: NetworkName;
  rpcUrl?: string;
  networkPassphrase?: string;
  defaultFee?: string;
  defaultTimeoutSeconds?: number;
}

export interface SubmitTxOptions {
  pollIntervalMs?: number;
  maxAttempts?: number;
}

let cachedReadDummyPublicKey: string | undefined;
function getReadDummyPublicKey(): string {
  if (!cachedReadDummyPublicKey) {
    cachedReadDummyPublicKey = Keypair.random().publicKey();
  }
  return cachedReadDummyPublicKey;
}

export function resolveNetworkConfig(
  config: SorobanClientConfig = {}
): Pick<NetworkConfig, "rpcUrl" | "networkPassphrase"> {
  const preset = NETWORK_PRESETS[config.network ?? "testnet"];
  return {
    rpcUrl: config.rpcUrl ?? preset.rpcUrl,
    networkPassphrase: config.networkPassphrase ?? preset.networkPassphrase,
  };
}

export class SorobanClient {
  readonly server: rpc.Server;
  readonly networkPassphrase: string;
  readonly defaultFee: string;
  readonly defaultTimeoutSeconds: number;

  constructor(config: SorobanClientConfig = {}) {
    const resolved = resolveNetworkConfig(config);
    this.server = new rpc.Server(resolved.rpcUrl, {
      allowHttp: resolved.rpcUrl.startsWith("http://"),
    });
    this.networkPassphrase = resolved.networkPassphrase;
    this.defaultFee = config.defaultFee ?? DEFAULT_TX_FEE;
    this.defaultTimeoutSeconds =
      config.defaultTimeoutSeconds ?? DEFAULT_TX_TIMEOUT_SECONDS;
  }

  /**
   * Simulates a read-only contract call and decodes its return value.
   */
  async simulateRead<T>(
    contractId: string,
    method: string,
    args: xdr.ScVal[] = [],
    sourcePublicKey: string = getReadDummyPublicKey()
  ): Promise<T> {
    const contract = new Contract(contractId);
    const dummyAccount = new Account(sourcePublicKey, "0");
    const tx = new TransactionBuilder(dummyAccount, {
      fee: this.defaultFee,
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(this.defaultTimeoutSeconds)
      .build();

    const sim = await this.server.simulateTransaction(tx);

    if (rpc.Api.isSimulationError(sim)) {
      const code = parseContractErrorCode(sim.error);
      if (code !== undefined) {
        throw new ContractInvocationError(
          CONTRACT_ERROR_MESSAGES[code],
          code,
          sim.error
        );
      }
      throw new SimulationError(
        `Simulation failed for ${method}: ${sim.error}`,
        sim.error
      );
    }

    if (!sim.result?.retval) {
      throw new SimulationError(`No return value from ${method}`);
    }

    return scValToNative(sim.result.retval) as T;
  }

  /**
   * Builds and prepares an unsigned Soroban contract invocation transaction.
   */
  async buildContractCallTx(
    contractId: string,
    method: string,
    args: xdr.ScVal[],
    sourcePublicKey: string,
    options: TxBuildOptions = {}
  ): Promise<BuiltTransaction> {
    if (!StrKey.isValidEd25519PublicKey(sourcePublicKey)) {
      throw new ValidationError(
        `Invalid Stellar public key for transaction source: "${sourcePublicKey}"`,
        "sourcePublicKey"
      );
    }
    const account = await this.server.getAccount(sourcePublicKey);
    const contract = new Contract(contractId);

    const tx = new TransactionBuilder(account, {
      fee: options.fee ?? this.defaultFee,
      networkPassphrase: this.networkPassphrase,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(options.timeoutSeconds ?? this.defaultTimeoutSeconds)
      .build();

    try {
      const prepared = await this.server.prepareTransaction(tx);
      return {
        xdr: prepared.toXDR(),
        networkPassphrase: this.networkPassphrase,
      };
    } catch (error) {
      const code = parseContractErrorCode(error);
      if (code !== undefined) {
        throw new ContractInvocationError(
          CONTRACT_ERROR_MESSAGES[code],
          code,
          error
        );
      }
      throw new SimulationError(
        `Failed to prepare transaction for ${method}: ${error instanceof Error ? error.message : String(error)}`,
        error
      );
    }
  }

  /**
   * Submits a signed transaction XDR and polls until finalized.
   */
  async submitSignedTx(
    signedXdr: string,
    pollIntervalMs = 1500,
    maxAttempts = 20
  ): Promise<rpc.Api.GetSuccessfulTransactionResponse> {
    if (!Number.isFinite(pollIntervalMs) || pollIntervalMs < 0) {
      throw new RangeError("pollIntervalMs must be a non-negative number.");
    }
    if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
      throw new RangeError("maxAttempts must be a positive integer.");
    }

    const tx = TransactionBuilder.fromXDR(signedXdr, this.networkPassphrase);
    let sendResult = await this.server.sendTransaction(tx);
    let sendAttempts = 0;
    const maxSendRetries = 3;
    while (sendResult.status === "TRY_AGAIN_LATER" && sendAttempts < maxSendRetries) {
      sendAttempts++;
      if (pollIntervalMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
      }
      sendResult = await this.server.sendTransaction(tx);
    }

    if (
      sendResult.status === "ERROR" ||
      sendResult.status === "DUPLICATE" ||
      sendResult.status === "TRY_AGAIN_LATER"
    ) {
      const code = parseContractErrorCode(sendResult.errorResult);
      if (code !== undefined) {
        throw new ContractInvocationError(
          CONTRACT_ERROR_MESSAGES[code],
          code,
          sendResult.errorResult
        );
      }
      throw new ContractInvocationError(
        `Transaction submission failed: ${sendResult.status}`,
        undefined,
        sendResult.errorResult
      );
    }

    let lastPollError: unknown;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const txStatus = await this.server.getTransaction(sendResult.hash);
        lastPollError = undefined;
        if (txStatus.status === rpc.Api.GetTransactionStatus.SUCCESS) {
          return txStatus;
        }
        if (txStatus.status === rpc.Api.GetTransactionStatus.FAILED) {
          const code = parseContractErrorCode(txStatus);
          throw new ContractInvocationError(
            code !== undefined
              ? CONTRACT_ERROR_MESSAGES[code]
              : "Transaction execution failed on-chain.",
            code,
            txStatus
          );
        }
      } catch (err) {
        if (err instanceof ContractInvocationError) {
          throw err;
        }
        lastPollError = err;
      }
      if (attempt < maxAttempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
      }
    }

    if (lastPollError) {
      throw new ContractInvocationError(
        `Timed out polling transaction ${sendResult.hash} due to RPC error: ${lastPollError instanceof Error ? lastPollError.message : String(lastPollError)}`,
        undefined,
        lastPollError
      );
    }

    throw new ContractInvocationError(
      `Timed out waiting for transaction ${sendResult.hash}`
    );
  }

  /**
   * Signs an unsigned transaction with the provided signer callback and submits it.
   */
  async signAndSubmit(
    builtTx: BuiltTransaction,
    sign: SignerFn,
    options?: SubmitTxOptions
  ): Promise<rpc.Api.GetSuccessfulTransactionResponse> {
    const signedXdr = await sign(builtTx.xdr, {
      networkPassphrase: builtTx.networkPassphrase,
    });
    if (options) {
      return this.submitSignedTx(
        signedXdr,
        options.pollIntervalMs,
        options.maxAttempts
      );
    }
    return this.submitSignedTx(signedXdr);
  }

  /**
   * Fetches raw Soroban contract events for a given contract ID.
   */
  getContractEvents(
    contractId: string,
    options: GetContractEventsOptions
  ): Promise<rpc.Api.GetEventsResponse> {
    const filter: rpc.Api.EventFilter = {
      type: "contract",
      contractIds: [contractId],
      ...(options.topics ? { topics: options.topics } : {}),
    };

    const request: rpc.Api.GetEventsRequest =
      "cursor" in options && options.cursor !== undefined
        ? {
            filters: [filter],
            cursor: options.cursor,
            ...(options.limit !== undefined ? { limit: options.limit } : {}),
          }
        : {
            filters: [filter],
            startLedger: options.startLedger,
            ...(options.endLedger !== undefined
              ? { endLedger: options.endLedger }
              : {}),
            ...(options.limit !== undefined ? { limit: options.limit } : {}),
          };

    return this.server.getEvents(request);
  }
}

/**
 * Decodes the `returnValue` ScVal from a successful Soroban transaction response.
 */
export function decodeTransactionReturnValue<T>(
  txResponse: rpc.Api.GetSuccessfulTransactionResponse
): T | undefined {
  if (!txResponse.returnValue) {
    return undefined;
  }
  return scValToNative(txResponse.returnValue) as T;
}
