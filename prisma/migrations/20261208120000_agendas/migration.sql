
-- CreateEnum
CREATE TYPE "PushScope" AS ENUM ('PARTICIPATING', 'ALL');

-- AlterTable
ALTER TABLE "household" ADD COLUMN     "googleClient" BYTEA;

-- AlterTable
ALTER TABLE "calendar_account" ADD COLUMN     "accountLabel" TEXT,
ADD COLUMN     "activatedAt" TIMESTAMPTZ,
ADD COLUMN     "calendars" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "deletionAnswer" TEXT,
ADD COLUMN     "homeUrl" TEXT,
ADD COLUMN     "journal" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "pendingDeletions" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "pushCalendarId" TEXT,
ADD COLUMN     "pushEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pushScope" "PushScope" NOT NULL DEFAULT 'PARTICIPATING',
ADD COLUMN     "pushVisibility" "AppointmentVisibility" NOT NULL DEFAULT 'HOUSEHOLD';

-- CreateTable
CREATE TABLE "pushed_event" (
    "calendarAccountId" UUID NOT NULL,
    "remoteId" TEXT NOT NULL,
    "key" TEXT,
    "etag" TEXT,
    "endAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "pushed_event_pkey" PRIMARY KEY ("calendarAccountId","remoteId")
);

-- CreateIndex
CREATE INDEX "pushed_event_calendarAccountId_key_idx" ON "pushed_event"("calendarAccountId", "key");

-- AddForeignKey
ALTER TABLE "pushed_event" ADD CONSTRAINT "pushed_event_calendarAccountId_fkey" FOREIGN KEY ("calendarAccountId") REFERENCES "calendar_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

