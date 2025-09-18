-- AlterTable
ALTER TABLE "public"."Message" ADD COLUMN     "recipientId" UUID,
ALTER COLUMN "roomName" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "public"."Message" ADD CONSTRAINT "Message_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
