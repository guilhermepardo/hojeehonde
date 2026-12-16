-- CreateTable
CREATE TABLE "event_images" (
    "id" UUID NOT NULL,
    "storage_key" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_images_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "event_images_storage_key_key" ON "event_images"("storage_key");

-- CreateIndex
CREATE INDEX "event_images_uploaded_by_idx" ON "event_images"("uploaded_by");

-- AddForeignKey
ALTER TABLE "event_images" ADD CONSTRAINT "event_images_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
