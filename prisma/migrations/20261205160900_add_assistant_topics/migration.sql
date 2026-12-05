-- CreateTable
CREATE TABLE "assistant_topics" (
    "id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "category" VARCHAR(100),
    "answer" TEXT NOT NULL,
    "cta_label" VARCHAR(100),
    "cta_url" VARCHAR(300),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "click_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "assistant_topics_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "assistant_topics_is_active_sort_order_idx" ON "assistant_topics"("is_active", "sort_order");
