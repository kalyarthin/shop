-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "confirmation_message" TEXT,
ALTER COLUMN "status" SET DEFAULT 'PENDING';
