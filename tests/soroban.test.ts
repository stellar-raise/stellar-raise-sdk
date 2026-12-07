import {
  Account,
  Keypair,
  TransactionBuilder,
  nativeToScVal,
  rpc,
} from "@stellar/stellar-sdk";
import { describe, expect, it, vi } from "vitest";
import { NETWORK_PRESETS } from "../src/constants";
import {
  SorobanClient,
  decodeTransactionReturnValue,
  resolveNetworkConfig,
} from "../src/client/soroban";
import {
  ContractErrorCode,
  ContractInvocationError,
  SimulationError,
} from "../src/errors";

describe("SorobanClient", () => {
  const contractId = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
  const source = Keypair.random().publicKey();

  it("resolves network presets and custom overrides", () => {
    expect(resolveNetworkConfig()).toEqual({
      rpcUrl: NETWORK_PRESETS.testnet.rpcUrl,
      networkPassphrase: NETWORK_PRESETS.testnet.networkPassphrase,
    });
    expect(resolveNetworkConfig({ network: "mainnet" })).toEqual({
      rpcUrl: NETWORK_PRESETS.mainnet.rpcUrl,
      networkPassphrase: NETWORK_PRESETS.mainnet.networkPassphrase,
    });
    expect(
      resolveNetworkConfig({
        network: "testnet",
        rpcUrl: "http://localhost:8000/rpc",
        networkPassphrase: "Custom Passphrase",
      })
    ).toEqual({
      rpcUrl: "http://localhost:8000/rpc",
      networkPassphrase: "Custom Passphrase",
    });
  });

  it("simulateRead decodes return value and maps errors", async () => {
    const client = new SorobanClient({ network: "testnet" });
    const simSpy = vi.spyOn(client.server, "simulateTransaction");

    simSpy.mockResolvedValueOnce({
      result: { retval: nativeToScVal(42, { type: "u32" }) },
    } as unknown as rpc.Api.SimulateTransactionResponse);
    await expect(client.simulateRead<number>(contractId, "version")).resolves.toBe(
      42
    );

    simSpy.mockResolvedValueOnce({
      error: "HostError: Error(Contract, #15)",
    } as unknown as rpc.Api.SimulateTransactionResponse);
    await expect(
      client.simulateRead(contractId, "contribute")
    ).rejects.toMatchObject({
      name: "ContractInvocationError",
      code: ContractErrorCode.BelowMinimum,
    });

    simSpy.mockResolvedValueOnce({
      error: "HostError: unexpected trap",
    } as unknown as rpc.Api.SimulateTransactionResponse);
    await expect(client.simulateRead(contractId, "goal")).rejects.toBeInstanceOf(
      SimulationError
    );

    simSpy.mockResolvedValueOnce({
      result: {},
    } as unknown as rpc.Api.SimulateTransactionResponse);
    await expect(client.simulateRead(contractId, "goal")).rejects.toBeInstanceOf(
      SimulationError
    );
  });

  it("buildContractCallTx builds prepared tx and wraps prepare errors", async () => {
    const client = new SorobanClient({ network: "testnet" });
    const account = new Account(source, "10");
    vi.spyOn(client.server, "getAccount").mockResolvedValue(account);

    const dummyPrepared = new TransactionBuilder(account, {
      fee: "100000",
      networkPassphrase: client.networkPassphrase,
    })
      .setTimeout(30)
      .build();

    const prepSpy = vi.spyOn(client.server, "prepareTransaction");
    prepSpy.mockResolvedValueOnce(dummyPrepared);

    const built = await client.buildContractCallTx(
      contractId,
      "goal",
      [],
      source
    );
    expect(built.xdr).toBe(dummyPrepared.toXDR());
    expect(built.networkPassphrase).toBe(client.networkPassphrase);

    prepSpy.mockRejectedValueOnce(new Error("Error(Contract, #18)"));
    await expect(
      client.buildContractCallTx(contractId, "goal", [], source)
    ).rejects.toMatchObject({
      code: ContractErrorCode.InvalidParameter,
    });

    prepSpy.mockRejectedValueOnce(new Error("RPC unreachable"));
    await expect(
      client.buildContractCallTx(contractId, "goal", [], source)
    ).rejects.toBeInstanceOf(SimulationError);
  });

  it("submitSignedTx handles SUCCESS, FAILED, ERROR, DUPLICATE, TRY_AGAIN_LATER, and timeout", async () => {
    const client = new SorobanClient({ network: "testnet" });
    const kp = Keypair.random();
    const tx = new TransactionBuilder(new Account(kp.publicKey(), "1"), {
      fee: "100000",
      networkPassphrase: client.networkPassphrase,
    })
      .setTimeout(30)
      .build();
    tx.sign(kp);
    const signedXdr = tx.toXDR();

    const sendSpy = vi.spyOn(client.server, "sendTransaction");
    const getSpy = vi.spyOn(client.server, "getTransaction");

    sendSpy.mockResolvedValueOnce({
      status: "PENDING",
      hash: "abc",
    } as unknown as rpc.Api.SendTransactionResponse);
    getSpy.mockResolvedValueOnce({
      status: rpc.Api.GetTransactionStatus.SUCCESS,
      returnValue: nativeToScVal("ok", { type: "string" }),
    } as unknown as rpc.Api.GetSuccessfulTransactionResponse);

    const okRes = await client.submitSignedTx(signedXdr, 0, 2);
    expect(decodeTransactionReturnValue<string>(okRes)).toBe("ok");

    sendSpy.mockResolvedValueOnce({
      status: "PENDING",
      hash: "def",
    } as unknown as rpc.Api.SendTransactionResponse);
    getSpy.mockResolvedValueOnce({
      status: rpc.Api.GetTransactionStatus.FAILED,
      resultXdr: "Error(Contract, #17)",
    } as unknown as rpc.Api.GetFailedTransactionResponse);
    await expect(client.submitSignedTx(signedXdr, 0, 1)).rejects.toMatchObject({
      code: ContractErrorCode.Unauthorized,
    });

    for (const badStatus of ["ERROR", "DUPLICATE", "TRY_AGAIN_LATER"] as const) {
      sendSpy.mockResolvedValueOnce({
        status: badStatus,
        errorResult: badStatus === "ERROR" ? "Error(Contract, #6)" : undefined,
      } as unknown as rpc.Api.SendTransactionResponse);
      await expect(
        client.submitSignedTx(signedXdr, 0, 1)
      ).rejects.toBeInstanceOf(ContractInvocationError);
    }

    sendSpy.mockResolvedValueOnce({
      status: "PENDING",
      hash: "timeout",
    } as unknown as rpc.Api.SendTransactionResponse);
    getSpy.mockResolvedValue({
      status: rpc.Api.GetTransactionStatus.NOT_FOUND,
    } as unknown as rpc.Api.GetMissingTransactionResponse);
    await expect(client.submitSignedTx(signedXdr, 0, 2)).rejects.toThrow(
      /Timed out/
    );
  });

  it("signAndSubmit signs built tx and submits", async () => {
    const client = new SorobanClient({ network: "testnet" });
    const submitSpy = vi
      .spyOn(client, "submitSignedTx")
      .mockResolvedValue({
        status: rpc.Api.GetTransactionStatus.SUCCESS,
      } as unknown as rpc.Api.GetSuccessfulTransactionResponse);

    const signer = vi.fn().mockResolvedValue("SIGNED_XDR");
    await client.signAndSubmit(
      { xdr: "UNSIGNED_XDR", networkPassphrase: client.networkPassphrase },
      signer
    );

    expect(signer).toHaveBeenCalledWith("UNSIGNED_XDR", {
      networkPassphrase: client.networkPassphrase,
    });
    expect(submitSpy).toHaveBeenCalledWith("SIGNED_XDR");

    await client.signAndSubmit(
      { xdr: "UNSIGNED_XDR", networkPassphrase: client.networkPassphrase },
      signer,
      { pollIntervalMs: 500, maxAttempts: 5 }
    );
    expect(submitSpy).toHaveBeenLastCalledWith("SIGNED_XDR", 500, 5);
  });

  it("decodeTransactionReturnValue handles missing returnValue", () => {
    const empty = {
      status: rpc.Api.GetTransactionStatus.SUCCESS,
    } as unknown as rpc.Api.GetSuccessfulTransactionResponse;
    expect(decodeTransactionReturnValue(empty)).toBeUndefined();
  });
});
