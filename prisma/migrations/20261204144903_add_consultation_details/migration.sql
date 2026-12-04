-- CreateEnum
CREATE TYPE "photo_angle_enum" AS ENUM ('FRONT', 'RIGHT_PROFILE', 'LEFT_PROFILE', 'BOTTOM', 'OTHER');

-- AlterTable
ALTER TABLE "consultation_attachments" ADD COLUMN     "angle" "photo_angle_enum" NOT NULL DEFAULT 'OTHER';

-- AlterTable
ALTER TABLE "consultation_requests" ADD COLUMN     "age" INTEGER,
ADD COLUMN     "city" VARCHAR(100),
ADD COLUMN     "has_breathing_issue" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "has_previous_surgery" BOOLEAN NOT NULL DEFAULT false;
