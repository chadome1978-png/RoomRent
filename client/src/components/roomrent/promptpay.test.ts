import { describe, expect, it } from "vitest";
import { createPromptPayPayload, hasPaymentRecipient, isValidBankAccount, isValidPromptPayId, normalizeBankAccount, normalizePromptPayId } from "./promptpay";

describe("PromptPay QR payload", () => {
  it("normalizes a mobile ID and validates supported lengths", () => {
    expect(normalizePromptPayId("0-000 0000 00")).toBe("0000000000");
    expect(isValidPromptPayId("0000000000")).toBe(true);
    expect(isValidPromptPayId("0000000000000")).toBe(true);
    expect(isValidPromptPayId("000000000000000")).toBe(true);
    expect(isValidPromptPayId("1000000000")).toBe(false);
    expect(isValidPromptPayId("000000000")).toBe(false);
  });

  it("creates an editable-amount payload when no amount is supplied", () => {
    const payload = createPromptPayPayload("0-000-0000-00");
    expect(payload).not.toContain("54075790.00");
    expect(payload).toContain("5303764");
    expect(payload).toMatch(/6304[0-9A-F]{4}$/);
  });

  it("can still create a fixed-amount payload for compatibility", () => {
    const payload = createPromptPayPayload("0-000-0000-00", 5790);
    expect(payload).toContain("54075790.00");
    expect(payload).toContain("5303764");
    expect(payload).toMatch(/6304[0-9A-F]{4}$/);
  });

  it("rejects invalid identifiers and non-positive amounts", () => {
    expect(() => createPromptPayPayload("123", 100)).toThrow("PromptPay ID");
    expect(() => createPromptPayPayload("0000000000", 0)).toThrow("มากกว่า 0");
  });

  it("accepts bank account numbers for manual transfer display only", () => {
    expect(normalizeBankAccount("123-456-7890")).toBe("1234567890");
    expect(isValidBankAccount("1234567890")).toBe(true);
    expect(isValidBankAccount("12345")).toBe(false);
  });

  it("requires a bank account for the current bank-only payment flow", () => {
    expect(hasPaymentRecipient({ id: "0000000000", bankAccount: "1234567890" })).toBe(true);
    expect(hasPaymentRecipient({ id: "0000000000" })).toBe(false);
  });
});
