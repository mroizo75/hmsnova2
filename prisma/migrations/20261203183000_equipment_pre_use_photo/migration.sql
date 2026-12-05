-- Bilder på daglig kontroll før bruk. FuA § 12-8.

CREATE TABLE `EquipmentPreUsePhoto` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `checkId` VARCHAR(191) NOT NULL,
    `fileKey` TEXT NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `mime` VARCHAR(191) NOT NULL,
    `size` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `EquipmentPreUsePhoto_tenantId_idx`(`tenantId`),
    INDEX `EquipmentPreUsePhoto_checkId_idx`(`checkId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `EquipmentPreUsePhoto` ADD CONSTRAINT `EquipmentPreUsePhoto_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `EquipmentPreUsePhoto` ADD CONSTRAINT `EquipmentPreUsePhoto_checkId_fkey` FOREIGN KEY (`checkId`) REFERENCES `EquipmentPreUseCheck`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
