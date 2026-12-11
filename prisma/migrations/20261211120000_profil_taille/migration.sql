-- Sexe et taille dans le profil du compte
ALTER TABLE "user" ADD COLUMN "sex" TEXT,
ADD COLUMN "heightCm" SMALLINT;

-- La taille déjà saisie dans Santé passe dans le profil du compte
UPDATE "user" u SET "heightCm" = hp."heightCm"
FROM "health_profile" hp
WHERE hp."userId" = u."id" AND hp."heightCm" IS NOT NULL;

-- Le sexe déjà choisi comme repère pour l'eau
UPDATE "user" u SET "sex" = hp."waterReference"
FROM "health_profile" hp
WHERE hp."userId" = u."id" AND hp."waterReference" IN ('HOMME', 'FEMME');

-- Le suivi de taille
ALTER TABLE "health_profile" ADD COLUMN "heightTracking" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "health_height" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,
    "cm" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    "deletedAt" TIMESTAMPTZ,

    CONSTRAINT "health_height_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "health_height_userId_at_idx" ON "health_height"("userId", "at");

-- AddForeignKey
ALTER TABLE "health_height" ADD CONSTRAINT "health_height_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
