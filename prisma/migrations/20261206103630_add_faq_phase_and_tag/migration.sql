-- CreateEnum
CREATE TYPE "faq_phase_enum" AS ENUM ('BEFORE_SURGERY', 'AFTER_SURGERY', 'GENERAL');

-- AlterTable
ALTER TABLE "faqs" ADD COLUMN     "phase" "faq_phase_enum" NOT NULL DEFAULT 'GENERAL',
ADD COLUMN     "tag" VARCHAR(100);

-- CreateIndex
CREATE INDEX "faqs_phase_is_published_sort_order_idx" ON "faqs"("phase", "is_published", "sort_order");
