import { describe, expect, it } from "vitest";
import {
  idempotencyKeySchema,
  recordPaymentsBody,
} from "../../src/modules/payments/payments.schema.js";

describe("payment idempotency schema (BUG-CLT-001)", () => {
  it("accepts valid idempotency keys in header or request body", () => {
    expect(idempotencyKeySchema.safeParse("f47ac10b-58cc-4372-a567-0e02b2c3d479").success).toBe(
      true,
    );
    const parsed = recordPaymentsBody.safeParse({
      customerId: "C101",
      lines: [{ itemId: "IT1", amount: 400 }],
      idempotencyKey: "tap-key-001",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects empty, oversized or whitespace-containing idempotency keys", () => {
    expect(idempotencyKeySchema.safeParse("").success).toBe(false);
    expect(idempotencyKeySchema.safeParse("   ").success).toBe(false);
    expect(idempotencyKeySchema.safeParse("has spaces").success).toBe(false);
    expect(idempotencyKeySchema.safeParse("x".repeat(129)).success).toBe(false);
  });
});
