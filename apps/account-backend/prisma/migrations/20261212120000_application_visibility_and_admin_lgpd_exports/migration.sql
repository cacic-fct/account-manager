CREATE TABLE "ApplicationVisibility" (
    "id" INTEGER NOT NULL,
    "visibleClientIds" TEXT[] NOT NULL,
    CONSTRAINT "ApplicationVisibility_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "lgpd_requests"
  ADD COLUMN "initiatedByAdmin" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "incomplete" BOOLEAN NOT NULL DEFAULT false;
