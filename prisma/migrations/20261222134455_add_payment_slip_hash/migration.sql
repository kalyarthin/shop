-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "payment_slip_hash" TEXT;

-- CreateIndex
CREATE INDEX "idx_orders_payment_slip_hash" ON "orders"("payment_slip_hash");
