-- Daglig kontroll før bruk. FuA § 10-6, § 12-5 og § 12-8.

CREATE TABLE `EquipmentPreUseCheck` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `equipmentId` VARCHAR(191) NOT NULL,
    `checkedOn` DATETIME(3) NOT NULL,
    `result` ENUM('OK', 'DEVIATION') NOT NULL,
    `items` JSON NOT NULL,
    `note` TEXT NULL,
    `performedById` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `EquipmentPreUseCheck_equipmentId_checkedOn_key`(`equipmentId`, `checkedOn`),
    INDEX `EquipmentPreUseCheck_tenantId_checkedOn_idx`(`tenantId`, `checkedOn`),
    INDEX `EquipmentPreUseCheck_performedById_idx`(`performedById`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `EquipmentPreUseCheck` ADD CONSTRAINT `EquipmentPreUseCheck_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `EquipmentPreUseCheck` ADD CONSTRAINT `EquipmentPreUseCheck_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `EquipmentApproval`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `EquipmentPreUseCheck` ADD CONSTRAINT `EquipmentPreUseCheck_performedById_fkey` FOREIGN KEY (`performedById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
