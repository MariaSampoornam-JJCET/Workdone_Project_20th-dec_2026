-- CreateEnum
CREATE TYPE "AdmissionActivity" AS ENUM ('ENQUIRY_CALLS', 'COUNSELLING', 'DOCUMENT_VERIFICATION', 'SCHOOL_VISIT', 'CAMPAIGN', 'APPLICATION_PROCESSING', 'OTHER');

-- CreateEnum
CREATE TYPE "ResearchType" AS ENUM ('ATAL_FDP', 'JOURNAL', 'CONFERENCE', 'PATENT', 'BOOK', 'OTHER');

-- CreateEnum
CREATE TYPE "ResearchStage" AS ENUM ('PLANNING', 'IN_PROGRESS', 'DRAFT_READY', 'SUBMITTED', 'UNDER_REVIEW', 'REVISION', 'ACCEPTED', 'PUBLISHED', 'REGISTERED', 'ATTENDING', 'COMPLETED', 'FILED', 'GRANTED');

-- AlterEnum
BEGIN;
CREATE TYPE "WorkCategory_new" AS ENUM ('NOTES_PREP', 'LOG_BOOK', 'COURSE_FILE', 'MEETING', 'OTHER', 'ATTENDANCE_MONITORING', 'COACHING', 'RECORD_CORRECTION', 'PAPER_CORRECTION', 'MARK_ENTRY', 'INVIGILATION');
ALTER TABLE "OtherWorkItem" ALTER COLUMN "category" TYPE "WorkCategory_new" USING ("category"::text::"WorkCategory_new");
ALTER TYPE "WorkCategory" RENAME TO "WorkCategory_old";
ALTER TYPE "WorkCategory_new" RENAME TO "WorkCategory";
DROP TYPE "public"."WorkCategory_old";
COMMIT;

-- AlterTable
ALTER TABLE "PeriodItem" ADD COLUMN     "endHour" INTEGER,
ADD COLUMN     "isLab" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "FeesItem" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "classId" TEXT,
    "studentsContacted" INTEGER,
    "remarks" TEXT,

    CONSTRAINT "FeesItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdmissionItem" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "activity" "AdmissionActivity" NOT NULL,
    "count" INTEGER,
    "remarks" TEXT,

    CONSTRAINT "AdmissionItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResearchItem" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "type" "ResearchType" NOT NULL,
    "title" TEXT NOT NULL,
    "stage" "ResearchStage" NOT NULL,
    "notes" TEXT,

    CONSTRAINT "ResearchItem_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "FeesItem" ADD CONSTRAINT "FeesItem_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "DailyEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeesItem" ADD CONSTRAINT "FeesItem_classId_fkey" FOREIGN KEY ("classId") REFERENCES "ClassSection"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdmissionItem" ADD CONSTRAINT "AdmissionItem_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "DailyEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResearchItem" ADD CONSTRAINT "ResearchItem_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "DailyEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
