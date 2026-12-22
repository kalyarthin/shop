-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "car_number" TEXT,
ADD COLUMN     "delivery_date" TEXT,
ADD COLUMN     "delivery_line" TEXT,
ADD COLUMN     "delivery_note" TEXT,
ADD COLUMN     "delivery_sent_at" TIMESTAMPTZ,
ADD COLUMN     "delivery_time" TEXT;
