import { z } from "zod";
import { customerId, itemId, paymentId, riderId } from "../../utils/ids.js";
import { money } from "../../utils/money.js";
import { isoDate, pageQuery, prefixedId } from "../../utils/schemas.js";

export const idempotencyKeySchema = z
  .string()
  .trim()
  .min(1, "Idempotency key cannot be empty.")
  .max(128, "Idempotency key must be 128 characters or fewer.")
  .regex(
    /^[\x21-\x7E]+$/,
    "Idempotency key must contain printable ASCII characters without spaces.",
  );

export const recordPaymentsBody = z.object({
  customerId: prefixedId(customerId, "Customer not found."),
  lines: z
    .array(
      z.object({
        itemId: prefixedId(itemId, "Item not found."),
        amount: money("Enter a valid amount."),
      }),
    )
    .min(1, "Enter at least one payment.")
    .max(50),
  /** Optional idempotency token (can also be sent via the `Idempotency-Key` request header). */
  idempotencyKey: idempotencyKeySchema.optional(),
});

export const correctPaymentBody = z.object({
  amount: money("Enter a valid amount."),
  reason: z.string().trim().min(5, "A reason is required for every correction.").max(250),
});

export const idParam = z.object({ id: prefixedId(paymentId, "Payment not found.") });

export const listPaymentsQuery = pageQuery.extend({
  date: isoDate().optional(),
  riderId: prefixedId(riderId, "Invalid rider.").optional(),
  customerId: prefixedId(customerId, "Invalid customer.").optional(),
  itemId: prefixedId(itemId, "Invalid item.").optional(),
});
