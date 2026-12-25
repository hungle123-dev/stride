-- CreateEnum
CREATE TYPE "EmailTokenPurpose" AS ENUM ('RESET_PASSWORD', 'VERIFY_EMAIL');

-- AlterTable
ALTER TABLE "password_resets" ADD COLUMN     "purpose" "EmailTokenPurpose" NOT NULL DEFAULT 'RESET_PASSWORD';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "email_verified_at" TIMESTAMPTZ;
