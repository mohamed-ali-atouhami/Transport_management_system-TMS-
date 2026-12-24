-- Shipment.client: CASCADE -> RESTRICT (M1 delete-rule, tms_v2 only until production cutover step 8)
ALTER TABLE "Shipment" DROP CONSTRAINT "Shipment_clientId_fkey";

ALTER TABLE "Shipment"
ADD CONSTRAINT "Shipment_clientId_fkey"
FOREIGN KEY ("clientId") REFERENCES "ClientProfile"("id")
ON DELETE RESTRICT
ON UPDATE CASCADE;