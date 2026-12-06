/*
  Warnings:

  - Made the column `bookId` on table `Chapter` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "Chapter" ALTER COLUMN "bookId" SET NOT NULL;
