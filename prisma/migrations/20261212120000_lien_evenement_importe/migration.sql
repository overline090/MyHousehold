-- Ouvrir un rendez-vous importé dans son agenda d'origine
ALTER TABLE "external_event" ADD COLUMN "icalUid" TEXT,
ADD COLUMN "webUrl" TEXT;
