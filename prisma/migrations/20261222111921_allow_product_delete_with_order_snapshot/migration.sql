/*
  Warnings:

  - You are about to drop the column `deleted_at` on the `products` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "order_items" DROP CONSTRAINT "order_items_variant_id_fkey";

-- AlterTable
ALTER TABLE "order_items" ALTER COLUMN "variant_id" DROP NOT NULL;

-- AlterTable
ALTER TABLE "products" DROP COLUMN "deleted_at";

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE SET NULL ON UPDATE CASCADE;
