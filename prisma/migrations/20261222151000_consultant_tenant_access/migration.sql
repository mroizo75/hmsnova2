-- Ekstern HMS-konsulent får eksplisitt medlemskap per tenant. GDPR art. 5, 28 og 32.
ALTER TABLE `User`
  ADD COLUMN `consultantTenantSelectedAt` DATETIME(3) NULL;

ALTER TABLE `UserTenant`
  ADD COLUMN `isExternalConsultant` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `consultantAccessGrantedAt` DATETIME(3) NULL,
  ADD COLUMN `consultantAccessGrantedByUserId` VARCHAR(191) NULL,
  ADD COLUMN `consultantAccessSource` ENUM('CUSTOMER_ADMIN', 'SUPERADMIN', 'CUSTOMER_REGISTRATION') NULL;

CREATE INDEX `UserTenant_consultantAccessGrantedByUserId_idx` ON `UserTenant`(`consultantAccessGrantedByUserId`);
CREATE INDEX `UserTenant_isExternalConsultant_idx` ON `UserTenant`(`isExternalConsultant`);

ALTER TABLE `UserTenant`
  ADD CONSTRAINT `UserTenant_consultantAccessGrantedByUserId_fkey`
  FOREIGN KEY (`consultantAccessGrantedByUserId`) REFERENCES `User`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE `ConsultantAccessRequest` (
  `id` VARCHAR(191) NOT NULL,
  `tenantId` VARCHAR(191) NOT NULL,
  `groupId` VARCHAR(191) NOT NULL,
  `status` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  `decidedAt` DATETIME(3) NULL,
  `decidedByUserId` VARCHAR(191) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `ConsultantAccessRequest_tenantId_groupId_key`(`tenantId`, `groupId`),
  INDEX `ConsultantAccessRequest_tenantId_status_idx`(`tenantId`, `status`),
  INDEX `ConsultantAccessRequest_groupId_idx`(`groupId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `ConsultantAccessRequest`
  ADD CONSTRAINT `ConsultantAccessRequest_tenantId_fkey`
  FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `ConsultantAccessRequest`
  ADD CONSTRAINT `ConsultantAccessRequest_groupId_fkey`
  FOREIGN KEY (`groupId`) REFERENCES `CorporateGroup`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `ConsultantAccessRequest`
  ADD CONSTRAINT `ConsultantAccessRequest_decidedByUserId_fkey`
  FOREIGN KEY (`decidedByUserId`) REFERENCES `User`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
