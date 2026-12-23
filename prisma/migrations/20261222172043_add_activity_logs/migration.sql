-- CreateTable
CREATE TABLE "activity_logs" (
    "id" UUID NOT NULL,
    "user_id" TEXT,
    "order_code" TEXT,
    "action" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "ip_address" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_activity_logs_created" ON "activity_logs"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_activity_logs_order_created" ON "activity_logs"("order_code", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_activity_logs_action_created" ON "activity_logs"("action", "created_at" DESC);
