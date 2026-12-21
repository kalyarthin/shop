-- AlterTable
ALTER TABLE "customer_users" ADD COLUMN     "auth_provider" TEXT NOT NULL DEFAULT 'CREDENTIALS',
ADD COLUMN     "provider_account_id" TEXT,
ALTER COLUMN "password_hash" DROP NOT NULL;
