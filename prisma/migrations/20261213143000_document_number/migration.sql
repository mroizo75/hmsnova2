-- ISO 9001:2015 pkt. 7.5.2: dokumentert informasjon skal kunne identifiseres.
ALTER TABLE `Document` ADD COLUMN `documentNumber` VARCHAR(40) NULL;

CREATE UNIQUE INDEX `Document_tenantId_documentNumber_key` ON `Document`(`tenantId`, `documentNumber`);
