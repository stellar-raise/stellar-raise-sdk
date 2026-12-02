import { describe, expect, it } from "vitest";
import {
  CONTRACT_ERROR_MESSAGES,
  ContractErrorCode,
  ContractInvocationError,
  SimulationError,
  StellarRaiseError,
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
  });
});
