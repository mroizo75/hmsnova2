-- ISO 14001:2015 kap. 6.1.2: miljøaspekt kan inngå i risikovurderingen

ALTER TABLE `Risk`
  ADD COLUMN `environmentalAspectId` VARCHAR(191) NULL,
  ADD INDEX `Risk_environmentalAspectId_idx` (`environmentalAspectId`),
  ADD CONSTRAINT `Risk_environmentalAspectId_fkey`
    FOREIGN KEY (`environmentalAspectId`) REFERENCES `EnvironmentalAspect`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
