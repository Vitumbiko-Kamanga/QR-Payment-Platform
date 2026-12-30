-- CreateEnum
CREATE TYPE "FulfilmentStatus" AS ENUM ('NOT_STARTED', 'PREPARING', 'READY', 'COMPLETED');

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "fulfilmentStatus" "FulfilmentStatus" NOT NULL DEFAULT 'NOT_STARTED';
