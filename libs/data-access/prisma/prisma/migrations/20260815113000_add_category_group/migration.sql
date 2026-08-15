-- CreateEnum
CREATE TYPE "CategoryGroup" AS ENUM ('RESTAURANT', 'CAFE', 'MEAL_DRINKS');

-- AlterTable
ALTER TABLE "Category" ADD COLUMN "menuGroup" "CategoryGroup" NOT NULL DEFAULT 'RESTAURANT';

-- DropIndex
DROP INDEX IF EXISTS "Category_restaurantId_sortOrder_idx";

-- CreateIndex
CREATE INDEX "Category_restaurantId_menuGroup_sortOrder_idx" ON "Category"("restaurantId", "menuGroup", "sortOrder");
