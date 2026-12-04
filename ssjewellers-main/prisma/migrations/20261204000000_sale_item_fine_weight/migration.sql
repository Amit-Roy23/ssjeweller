-- Fine-gold billing: touch % + wastage % per sale line
ALTER TABLE "SaleItem" ADD COLUMN "touchBps" INTEGER,
ADD COLUMN "wastageBps" INTEGER,
ADD COLUMN "fineWeightMg" BIGINT;
