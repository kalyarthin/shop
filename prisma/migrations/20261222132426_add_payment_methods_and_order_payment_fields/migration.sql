-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "OrderStatus" ADD VALUE 'PENDING';
ALTER TYPE "OrderStatus" ADD VALUE 'PAYMENT_VERIFYING';
ALTER TYPE "OrderStatus" ADD VALUE 'PAID';
ALTER TYPE "OrderStatus" ADD VALUE 'REJECTED';

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "payment_slip_url" TEXT,
ADD COLUMN     "payment_submitted_at" TIMESTAMPTZ,
ADD COLUMN     "sender_phone" TEXT,
ADD COLUMN     "transaction_id" TEXT;

-- CreateTable
CREATE TABLE "payment_methods" (
    "id" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "account_name" TEXT NOT NULL,
    "phone_number" TEXT NOT NULL,
    "qr_image_url" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "note" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "payment_methods_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_payment_methods_active_created" ON "payment_methods"("is_active", "created_at" ASC);

-- CreateIndex
CREATE INDEX "idx_orders_transaction_id" ON "orders"("transaction_id");
