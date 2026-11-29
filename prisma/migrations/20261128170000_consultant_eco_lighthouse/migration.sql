-- Konsulent-konsern og Miljøfyrtårn-felleskriterier.
ALTER TABLE `CorporateGroup`
  ADD COLUMN `kind` ENUM('STANDARD', 'CONSULTANT') NOT NULL DEFAULT 'STANDARD',
  ADD COLUMN `commissionOrePerTenantMonth` INTEGER NOT NULL DEFAULT 10000,
  ADD COLUMN `consultantApproved` BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE `EcoLighthouseItem` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `criterionId` VARCHAR(16) NOT NULL,
    `theme` ENUM(
        'LEADERSHIP',
        'WORKING_ENVIRONMENT',
        'PROCUREMENT',
        'WASTE',
        'TRANSPORT',
        'ENERGY',
        'BIODIVERSITY',
        'OPENNESS'
    ) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `summary` TEXT NOT NULL,
    `status` ENUM('NOT_STARTED', 'IN_PROGRESS', 'DOCUMENTED', 'NOT_RELEVANT') NOT NULL DEFAULT 'NOT_STARTED',
    `ownerId` VARCHAR(191) NULL,
    `dueDate` DATETIME(3) NULL,
    `comment` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `EcoLighthouseItem_tenantId_criterionId_key`(`tenantId`, `criterionId`),
    INDEX `EcoLighthouseItem_tenantId_idx`(`tenantId`),
    INDEX `EcoLighthouseItem_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `EcoLighthouseItem` ADD CONSTRAINT `EcoLighthouseItem_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
