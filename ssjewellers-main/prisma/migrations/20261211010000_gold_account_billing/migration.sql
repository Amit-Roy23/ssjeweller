-- Gold-account (estimate) billing: fine gm balance per customer and per bill
ALTER TABLE "Customer" ADD COLUMN "fineBalanceMg" BIGINT NOT NULL DEFAULT 0;

ALTER TABLE "Sale" ADD COLUMN "billingMode" TEXT NOT NULL DEFAULT 'CASH',
ADD COLUMN "totalFineMg" BIGINT NOT NULL DEFAULT 0,
ADD COLUMN "fineDueMg" BIGINT NOT NULL DEFAULT 0,
ADD COLUMN "goldReceivedFineMg" BIGINT NOT NULL DEFAULT 0,
ADD COLUMN "openingAmountPaise" BIGINT NOT NULL DEFAULT 0,
ADD COLUMN "openingFineMg" BIGINT NOT NULL DEFAULT 0;
