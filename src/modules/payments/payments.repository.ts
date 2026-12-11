import { prisma } from "../../config/database.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { toPaise } from "../../domain/schedule.js";

type Db = Prisma.TransactionClient;

/**
 * Serialises concurrent requests sharing the same `(riderId, idempotencyKey)` so only the first
 * executes and subsequent arrivals replay the stored receipt once the transaction commits.
 */
export async function lockIdempotency(riderId: number, key: string, db: Db) {
  await db.$executeRaw`SELECT pg_advisory_xact_lock(${riderId}::int, hashtext(${key}))`;
}

export const findIdempotency = (riderId: number, key: string, db: Db = prisma) =>
  db.paymentIdempotency.findUnique({ where: { riderId_key: { riderId, key } } });

export const saveIdempotency = (
  data: { riderId: number; key: string; requestHash: string; receipt: Prisma.InputJsonValue },
  db: Db,
) => db.paymentIdempotency.create({ data });

/**
 * Takes a row lock on the items so concurrent payments/corrections on the same item are
 * serialised; balances read afterwards inside the same transaction can then be trusted.
 */
export async function lockItems(ids: number[], db: Db) {
  if (!ids.length) return;
  await db.$queryRaw`SELECT id FROM "Item" WHERE id = ANY(${ids}::int[]) ORDER BY id FOR UPDATE`;
}

/**
 * Detects rapid duplicate submissions (e.g. double-tapping "Confirm & Submit" without an
 * Idempotency-Key) by checking whether this rider recorded the exact same item+amount batch
 * for this customer on the same business date within the deduplication window.
 */
export async function hasRecentDuplicatePayment(
  params: {
    riderId: number;
    customerId: number;
    date: Date;
    wanted: ReadonlyMap<number, number>;
    since: Date;
  },
  db: Db,
): Promise<boolean> {
  const recent = await db.payment.findMany({
    where: {
      riderId: params.riderId,
      customerId: params.customerId,
      date: params.date,
      status: "COMPLETED",
      createdAt: { gte: params.since },
    },
    select: { itemId: true, amount: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  if (!recent.length) return false;

  const batches = new Map<number, Map<number, number>>();
  for (const row of recent) {
    const ts = row.createdAt.getTime();
    let batch = batches.get(ts);
    if (!batch) {
      batch = new Map();
      batches.set(ts, batch);
    }
    batch.set(row.itemId, (batch.get(row.itemId) ?? 0) + toPaise(row.amount));
  }

  for (const batch of batches.values()) {
    if (batch.size !== params.wanted.size) continue;
    let allMatch = true;
    for (const [id, paise] of params.wanted) {
      if (batch.get(id) !== paise) {
        allMatch = false;
        break;
      }
    }
    if (allMatch) return true;
  }
  return false;
}

/** itemId -> total paid, in paise. */
export async function paidByItem(ids: number[], db: Db = prisma) {
  const rows = await db.payment.groupBy({
    by: ["itemId"],
    where: { itemId: { in: ids } },
    _sum: { amount: true },
  });
  return new Map(rows.map((r) => [r.itemId, r._sum.amount ? toPaise(r._sum.amount) : 0]));
}

/** Reserves `n` payment ids so transaction numbers can embed them before insert. */
export async function nextIds(n: number, db: Db): Promise<number[]> {
  const rows = await db.$queryRaw<{ id: bigint }[]>`
    SELECT nextval(pg_get_serial_sequence('"Payment"', 'id')) AS id FROM generate_series(1, ${n}::int)`;
  return rows.map((r) => Number(r.id));
}

export const createMany = (data: Prisma.PaymentUncheckedCreateInput[], db: Db) =>
  db.payment.createManyAndReturn({ data });

export const findWithItem = (id: number, db: Db = prisma) =>
  db.payment.findUnique({ where: { id }, include: { item: true, customer: true } });

export const updateAmount = (id: number, amount: string, db: Db) =>
  db.payment.update({ where: { id }, data: { amount, status: "CORRECTED" } });

export async function list(
  f: {
    /** Filter: payments collected by this rider. */
    riderId?: number;
    /** Authorisation scope for a rider: payments on their customers' items, or collected by them. */
    scopeRiderId?: number;
    customerId?: number;
    itemId?: number;
    date?: Date;
    skip: number;
    take: number;
  },
  db: Db = prisma,
) {
  const where: Prisma.PaymentWhereInput = {
    ...(f.riderId && { riderId: f.riderId }),
    ...(f.scopeRiderId && {
      OR: [{ riderId: f.scopeRiderId }, { customer: { riderId: f.scopeRiderId } }],
    }),
    ...(f.customerId && { customerId: f.customerId }),
    ...(f.itemId && { itemId: f.itemId }),
    ...(f.date && { date: f.date }),
  };
  const [rows, total] = await Promise.all([
    db.payment.findMany({ where, orderBy: { id: "desc" }, skip: f.skip, take: f.take }),
    db.payment.count({ where }),
  ]);
  return { rows, total };
}
