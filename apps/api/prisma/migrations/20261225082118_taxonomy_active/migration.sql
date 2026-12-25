-- AlterTable
ALTER TABLE "categories" ADD COLUMN     "is_active" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "sports" ADD COLUMN     "is_active" BOOLEAN NOT NULL DEFAULT true;
