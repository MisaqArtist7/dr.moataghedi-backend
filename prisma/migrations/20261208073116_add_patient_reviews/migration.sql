-- CreateEnum
CREATE TYPE "review_status_enum" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "patient_reviews" (
    "id" UUID NOT NULL,
    "patient_name" VARCHAR(120) NOT NULL,
    "rating" INTEGER NOT NULL DEFAULT 5,
    "comment" TEXT NOT NULL,
    "procedure_type" VARCHAR(120),
    "post_op_duration" VARCHAR(80),
    "would_recommend" BOOLEAN NOT NULL DEFAULT true,
    "phone" VARCHAR(15),
    "status" "review_status_enum" NOT NULL DEFAULT 'PENDING',
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "staff_reply" TEXT,
    "user_id" UUID,
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "patient_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "patient_reviews_status_is_featured_created_at_idx" ON "patient_reviews"("status", "is_featured", "created_at");

-- CreateIndex
CREATE INDEX "patient_reviews_user_id_idx" ON "patient_reviews"("user_id");

-- AddForeignKey
ALTER TABLE "patient_reviews" ADD CONSTRAINT "patient_reviews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_reviews" ADD CONSTRAINT "patient_reviews_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
