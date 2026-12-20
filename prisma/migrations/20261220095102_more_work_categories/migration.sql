-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "WorkCategory" ADD VALUE 'ATTENDANCE_MONITORING';
ALTER TYPE "WorkCategory" ADD VALUE 'COACHING';
ALTER TYPE "WorkCategory" ADD VALUE 'RECORD_CORRECTION';
ALTER TYPE "WorkCategory" ADD VALUE 'PAPER_CORRECTION';
ALTER TYPE "WorkCategory" ADD VALUE 'MARK_ENTRY';
ALTER TYPE "WorkCategory" ADD VALUE 'INVIGILATION';
ALTER TYPE "WorkCategory" ADD VALUE 'FEES_FOLLOWUP';
ALTER TYPE "WorkCategory" ADD VALUE 'RESEARCH';
