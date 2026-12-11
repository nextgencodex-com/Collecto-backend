-- CreateTable
CREATE TABLE "PaymentIdempotency" (
    "id" SERIAL NOT NULL,
    "riderId" INTEGER NOT NULL,
    "key" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "receipt" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentIdempotency_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PaymentIdempotency_createdAt_idx" ON "PaymentIdempotency"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentIdempotency_riderId_key_key" ON "PaymentIdempotency"("riderId", "key");

-- AddForeignKey
ALTER TABLE "PaymentIdempotency" ADD CONSTRAINT "PaymentIdempotency_riderId_fkey" FOREIGN KEY ("riderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
