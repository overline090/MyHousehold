
-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ActivityVerb" ADD VALUE 'LONG_TASK_WORKED';
ALTER TYPE "ActivityVerb" ADD VALUE 'LONG_TASK_FINISHED';

-- AlterEnum
ALTER TYPE "TaskKind" ADD VALUE 'LONG';

-- AlterTable
ALTER TABLE "task" ADD COLUMN     "finishedAt" TIMESTAMPTZ;

