-- AlterTable
ALTER TABLE "MenuItem" ADD COLUMN     "isPopular" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "rating" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "MenuItemTranslation" ADD COLUMN     "details" TEXT;
