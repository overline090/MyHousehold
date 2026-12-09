-- CreateTable
CREATE TABLE "health_profile" (
    "userId" UUID NOT NULL,
    "waterReference" TEXT,
    "waterGoalMl" INTEGER,
    "sportBoost" BOOLEAN NOT NULL DEFAULT true,
    "waterReminders" BOOLEAN NOT NULL DEFAULT false,
    "dayStart" SMALLINT NOT NULL DEFAULT 480,
    "dayEnd" SMALLINT NOT NULL DEFAULT 1260,
    "reminderEvery" SMALLINT NOT NULL DEFAULT 90,
    "heightCm" SMALLINT,
    "targetKg" DOUBLE PRECISION,
    "pace" TEXT NOT NULL DEFAULT 'DOUX',
    "sporty" BOOLEAN NOT NULL DEFAULT false,
    "shareDrinks" BOOLEAN NOT NULL DEFAULT false,
    "shareWeight" BOOLEAN NOT NULL DEFAULT false,
    "shareSport" BOOLEAN NOT NULL DEFAULT false,
    "followers" UUID[] DEFAULT ARRAY[]::UUID[],
    "childDrinks" BOOLEAN NOT NULL DEFAULT false,
    "childSport" BOOLEAN NOT NULL DEFAULT false,
    "childWeight" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "health_profile_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "health_drink" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,
    "ml" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "deletedAt" TIMESTAMPTZ,

    CONSTRAINT "health_drink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "health_weighing" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,
    "kg" DOUBLE PRECISION NOT NULL,
    "waistCm" DOUBLE PRECISION,
    "source" TEXT NOT NULL DEFAULT 'MANUEL',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "deletedAt" TIMESTAMPTZ,

    CONSTRAINT "health_weighing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "health_sport_reminder" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "days" SMALLINT NOT NULL,
    "times" TEXT[],
    "sameTime" BOOLEAN NOT NULL DEFAULT true,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "deletedAt" TIMESTAMPTZ,

    CONSTRAINT "health_sport_reminder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "health_drink_userId_at_idx" ON "health_drink"("userId", "at");

-- CreateIndex
CREATE INDEX "health_weighing_userId_at_idx" ON "health_weighing"("userId", "at");

-- CreateIndex
CREATE INDEX "health_sport_reminder_userId_idx" ON "health_sport_reminder"("userId");

-- AddForeignKey
ALTER TABLE "health_profile" ADD CONSTRAINT "health_profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_drink" ADD CONSTRAINT "health_drink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_weighing" ADD CONSTRAINT "health_weighing_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_sport_reminder" ADD CONSTRAINT "health_sport_reminder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

