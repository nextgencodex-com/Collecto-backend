import type { Request, Response } from "express";
import { HttpError, ok } from "../../utils/http.js";
import { pageMeta } from "../../utils/schemas.js";
import { idempotencyKeySchema } from "./payments.schema.js";
import * as service from "./payments.service.js";

export async function record(req: Request, res: Response) {
  const rawHeader = req.get("Idempotency-Key");
  const headerKey = rawHeader !== undefined ? idempotencyKeySchema.parse(rawHeader) : undefined;
  const bodyKey = req.body.idempotencyKey as string | undefined;
  if (headerKey !== undefined && bodyKey !== undefined && headerKey !== bodyKey) {
    throw new HttpError(422, "Idempotency-Key header and body idempotencyKey must match.");
  }
  const idempotencyKey = headerKey ?? bodyKey;
  const { receipt, replayed } = await service.record(req.user!, req.body, idempotencyKey);
  if (replayed) res.setHeader("Idempotent-Replay", "true");
  ok(res, receipt, "Payment recorded", 201);
}

export async function list(req: Request, res: Response) {
  const q = req.query as unknown as Parameters<typeof service.list>[1];
  const { rows, total } = await service.list(req.user!, q);
  ok(res, rows, "OK", 200, pageMeta(total, q.page, q.pageSize));
}

export async function correct(req: Request, res: Response) {
  ok(res, await service.correct(req.user!, Number(req.params.id), req.body), "Payment corrected");
}
