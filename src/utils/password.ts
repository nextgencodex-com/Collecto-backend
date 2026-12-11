import argon2 from "argon2";
import { z } from "zod";

export const hashPassword = (plain: string) => argon2.hash(plain, { type: argon2.argon2id });

export const verifyPassword = (hash: string, plain: string) =>
  argon2.verify(hash, plain).catch(() => false);

const COMMON_PASSWORDS = new Set([
  "1234",
  "12345",
  "123456",
  "1234567",
  "12345678",
  "123456789",
  "1234567890",
  "00000000",
  "11111111",
  "87654321",
  "password",
  "password1",
  "password123",
  "pass1234",
  "qwerty",
  "qwerty123",
  "qwertyuiop",
  "abc12345",
  "abcd1234",
  "admin123",
  "admin1234",
  "welcome1",
  "welcome123",
  "letmein1",
  "collecto",
  "collecto1",
  "collecto123",
  "rider123",
  "rider1234",
  "iloveyou",
]);

const SEQUENTIAL_PATTERNS = [
  "01234567",
  "12345678",
  "23456789",
  "98765432",
  "87654321",
  "abcdefgh",
  "qwertyui",
  "asdfghjk",
];

export const PASSWORD_REQUIREMENT_MESSAGE =
  "Password must be at least 8 characters long, include letters and a number or symbol (or be a 12+ character passphrase), and avoid common or predictable passwords such as 1234.";

/**
 * Validates password strength for rider account creation/updates (IMP-001).
 * Returns an error message when weak/predictable, or `null` when acceptable.
 */
export function validateStrongPassword(
  plain: string,
  context?: { username?: string; phone?: string },
): string | null {
  const trimmed = plain.trim();
  if (trimmed.length < 8) return PASSWORD_REQUIREMENT_MESSAGE;
  if (plain.length > 200) return "Password must be 200 characters or fewer.";

  const lower = trimmed.toLowerCase();
  const compact = lower.replace(/[\s._-]+/g, "");

  if (COMMON_PASSWORDS.has(lower) || COMMON_PASSWORDS.has(compact)) {
    return "This password is too common or easy to guess. Choose a stronger password or passphrase.";
  }

  // Reject single-character repeats like "aaaaaaaa" or "11111111"
  if (/^(.)\1+$/.test(compact)) {
    return "This password is too predictable. Avoid repeating a single character.";
  }

  // Reject pure numeric strings (e.g. PINs or phone numbers)
  if (/^\d+$/.test(compact)) {
    return PASSWORD_REQUIREMENT_MESSAGE;
  }

  // Reject obvious keyboard/numeric sequences when they make up the password
  if (SEQUENTIAL_PATTERNS.some((seq) => compact.includes(seq))) {
    return "This password contains a predictable sequence. Choose a stronger password or passphrase.";
  }

  const hasLetter = /[a-zA-Z]/.test(trimmed);
  const hasDigitOrSymbol = /[0-9]|[^a-zA-Z0-9\s]/.test(trimmed);
  const isPassphrase = trimmed.length >= 12 && /\s/.test(trimmed) && hasLetter;

  if (!hasLetter || (!hasDigitOrSymbol && !isPassphrase)) {
    return PASSWORD_REQUIREMENT_MESSAGE;
  }

  if (context?.username) {
    const u = context.username.trim().toLowerCase();
    if (
      u.length >= 3 &&
      (compact === u || compact === `${u}123` || compact === `${u}1234` || compact === `1234${u}`)
    ) {
      return "Password cannot match or trivially repeat the username.";
    }
  }

  if (context?.phone) {
    const digits = context.phone.replace(/\D/g, "");
    if (digits.length >= 7 && compact.includes(digits)) {
      return "Password cannot contain the rider's phone number.";
    }
  }

  return null;
}

export const strongPasswordSchema = z
  .string()
  .min(8, PASSWORD_REQUIREMENT_MESSAGE)
  .max(200, "Password must be 200 characters or fewer.")
  .superRefine((val, ctx) => {
    const err = validateStrongPassword(val);
    if (err) ctx.addIssue({ code: "custom", message: err });
  });
