-- Payment modes: RTGS and GOLD (customer pays in gold grams)
ALTER TYPE "PaymentMode" ADD VALUE IF NOT EXISTS 'RTGS';
ALTER TYPE "PaymentMode" ADD VALUE IF NOT EXISTS 'GOLD';

ALTER TABLE "Payment" ADD COLUMN "goldWeightMg" BIGINT,
ADD COLUMN "goldTouchBps" INTEGER,
ADD COLUMN "goldFineWeightMg" BIGINT,
ADD COLUMN "goldRatePaisePerGram" BIGINT;

-- Gram-only purchases: touch % and fine weight per purchase line
ALTER TABLE "PurchaseItem" ADD COLUMN "touchBps" INTEGER,
ADD COLUMN "fineWeightMg" BIGINT;
