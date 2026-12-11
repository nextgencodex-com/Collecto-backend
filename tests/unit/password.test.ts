import { describe, expect, it } from "vitest";
import { createRiderBody, updateRiderBody } from "../../src/modules/riders/riders.schema.js";
import { validateStrongPassword } from "../../src/utils/password.js";

describe("rider password strength validation (IMP-001)", () => {
  it("rejects short, common, numeric, sequential and repeated passwords with clear messages", () => {
    for (const weak of [
      "1234",
      "abcd",
      "12345678",
      "00000000",
      "11111111",
      "aaaaaaaa",
      "password",
      "password123",
      "qwerty123",
      "abcdefgh",
      "collecto123",
    ]) {
      const msg = validateStrongPassword(weak);
      expect(msg, `expected "${weak}" to be rejected`).not.toBeNull();
      expect(msg!.length).toBeGreaterThan(20);
    }
  });

  it("rejects passwords matching the rider's username or containing their phone number", () => {
    expect(
      createRiderBody.safeParse({
        name: "Kasun Perera",
        phone: "0772458812",
        area: "Maharagama",
        username: "kasun",
        password: "kasun1234",
      }).success,
    ).toBe(false);

    expect(
      createRiderBody.safeParse({
        name: "Kasun Perera",
        phone: "077 245 8812",
        area: "Maharagama",
        username: "kasun",
        password: " Rider0772458812 ",
      }).success,
    ).toBe(false);
  });

  it("accepts strong passwords and passphrases, and allows updates that omit password", () => {
    for (const strong of ["Rider#2026", "kasun9876", "rider-pass", "sunny morning breeze"]) {
      const parsed = createRiderBody.safeParse({
        name: "Kasun Perera",
        phone: "0772458812",
        area: "Maharagama",
        username: "kasun",
        password: strong,
      });
      expect(parsed.success, `expected "${strong}" to be accepted`).toBe(true);
    }

    expect(updateRiderBody.safeParse({ area: "Nugegoda" }).success).toBe(true);
    expect(updateRiderBody.safeParse({ password: "1234" }).success).toBe(false);
  });
});
