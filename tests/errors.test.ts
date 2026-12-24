import { describe, expect, it } from "vitest";
import {
  CONTRACT_ERROR_MESSAGES,
  ContractErrorCode,
  ContractInvocationError,
  SimulationError,
  StellarRaiseError,
  ValidationError,
  formatStellarRaiseError,
  isContractError,
  parseContractErrorCode,
} from "../src/errors";

describe("errors", () => {
  it("maps all 33 ContractErrorCode values to messages", () => {
    const numericCodes = Object.values(ContractErrorCode).filter(
      (v): v is number => typeof v === "number"
    );
    expect(numericCodes).toHaveLength(33);
    for (const code of numericCodes) {
      expect(CONTRACT_ERROR_MESSAGES[code as ContractErrorCode]).toBeTruthy();
    }
  });

  it("parses ContractErrorCode from Soroban RPC error strings", () => {
    expect(
      parseContractErrorCode("HostError: Error(Contract, #15) below min")
    ).toBe(ContractErrorCode.BelowMinimum);
    expect(
      parseContractErrorCode(new Error("transaction failed: Error(Contract, #28)"))
    ).toBe(ContractErrorCode.KycRequired);
    expect(parseContractErrorCode("Error(Contract, #999)")).toBeUndefined();
    expect(parseContractErrorCode("unrelated error")).toBeUndefined();
    expect(
      parseContractErrorCode({
        amount: 1000n,
        detail: "HostError: Error(Contract, #15)",
      })
    ).toBe(ContractErrorCode.BelowMinimum);
  });

  it("constructs typed error subclasses", () => {
    const inv = new ContractInvocationError(
      "Unauthorized",
      ContractErrorCode.Unauthorized,
      { raw: true }
    );
    expect(inv).toBeInstanceOf(StellarRaiseError);
    expect(inv.code).toBe(ContractErrorCode.Unauthorized);
    expect(inv.name).toBe("ContractInvocationError");

    const sim = new SimulationError("Sim failed", "err");
    expect(sim).toBeInstanceOf(StellarRaiseError);
    expect(sim.name).toBe("SimulationError");

    const val = new ValidationError("Invalid goal", "goal");
    expect(val).toBeInstanceOf(StellarRaiseError);
    expect(val.name).toBe("ValidationError");
    expect(val.field).toBe("goal");
  });

  it("checks and formats errors with isContractError and formatStellarRaiseError", () => {
    const kycErr = new ContractInvocationError(
      "raw message",
      ContractErrorCode.KycRequired
    );
    expect(isContractError(kycErr)).toBe(true);
    expect(isContractError(kycErr, ContractErrorCode.KycRequired)).toBe(true);
    expect(isContractError(kycErr, ContractErrorCode.Unauthorized)).toBe(false);
    expect(isContractError(new Error("other"))).toBe(false);

    expect(formatStellarRaiseError(kycErr)).toBe(
      CONTRACT_ERROR_MESSAGES[ContractErrorCode.KycRequired]
    );
    expect(
      formatStellarRaiseError(new ContractInvocationError("Timed out"))
    ).toBe("Timed out");
    expect(formatStellarRaiseError(new Error("RPC down"))).toBe("RPC down");
    expect(formatStellarRaiseError("plain error")).toBe("plain error");
    expect(formatStellarRaiseError(42)).toBe("42");
  });

  it("parses ContractErrorCode from diagnosticEventsXdr", async () => {
    const { xdr } = await import("@stellar/stellar-sdk");
    const contractErrScVal = xdr.ScVal.scvError(
      xdr.ScError.sceContract(ContractErrorCode.KycRequired)
    );
    const diag = new xdr.DiagnosticEvent({
      inSuccessfulContractCall: false,
      event: new xdr.ContractEvent({
        ext: new xdr.ExtensionPoint(0),
        contractId: null,
        type: xdr.ContractEventType.diagnostic(),
        body: new xdr.ContractEventBody(
          0,
          new xdr.ContractEventV0({
            topics: [contractErrScVal],
            data: xdr.ScVal.scvVoid(),
          })
        ),
      }),
    });

    expect(
      parseContractErrorCode({
        diagnosticEventsXdr: [diag],
      })
    ).toBe(ContractErrorCode.KycRequired);
    expect(
      parseContractErrorCode({
        diagnosticEventsXdr: [diag.toXDR("base64")],
      })
    ).toBe(ContractErrorCode.KycRequired);
  });
});
