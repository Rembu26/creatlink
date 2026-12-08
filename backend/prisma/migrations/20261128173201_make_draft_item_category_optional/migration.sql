-- DropForeignKey
ALTER TABLE "BookingDraftItem" DROP CONSTRAINT "BookingDraftItem_itemCategoryId_fkey";

-- AlterTable
ALTER TABLE "BookingDraftItem" ALTER COLUMN "itemCategoryId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "BookingDraftItem" ADD CONSTRAINT "BookingDraftItem_itemCategoryId_fkey" FOREIGN KEY ("itemCategoryId") REFERENCES "ItemCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
