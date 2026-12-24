-- Felles avviks- og tiltaksspor. AML § 5-1, IK-HMS § 5 nr. 7, ISO 9001 kap. 10.2.

ALTER TABLE `RuhReport`
  ADD COLUMN `incidentId` VARCHAR(191) NULL;

CREATE UNIQUE INDEX `RuhReport_incidentId_key` ON `RuhReport`(`incidentId`);

ALTER TABLE `RuhReport`
  ADD CONSTRAINT `RuhReport_incidentId_fkey`
  FOREIGN KEY (`incidentId`) REFERENCES `Incident`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `SkjenkeHendelse`
  ADD COLUMN `incidentId` VARCHAR(191) NULL;

CREATE UNIQUE INDEX `SkjenkeHendelse_incidentId_key` ON `SkjenkeHendelse`(`incidentId`);

ALTER TABLE `SkjenkeHendelse`
  ADD CONSTRAINT `SkjenkeHendelse_incidentId_fkey`
  FOREIGN KEY (`incidentId`) REFERENCES `Incident`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `GjesteHendelse`
  ADD COLUMN `incidentId` VARCHAR(191) NULL;

CREATE UNIQUE INDEX `GjesteHendelse_incidentId_key` ON `GjesteHendelse`(`incidentId`);

ALTER TABLE `GjesteHendelse`
  ADD CONSTRAINT `GjesteHendelse_incidentId_fkey`
  FOREIGN KEY (`incidentId`) REFERENCES `Incident`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `Measure`
  ADD COLUMN `sjaId` VARCHAR(191) NULL,
  ADD COLUMN `auditFindingId` VARCHAR(191) NULL,
  ADD COLUMN `employeeReviewActionId` VARCHAR(191) NULL,
  ADD COLUMN `managementReviewId` VARCHAR(191) NULL;

CREATE UNIQUE INDEX `Measure_auditFindingId_key` ON `Measure`(`auditFindingId`);
CREATE UNIQUE INDEX `Measure_employeeReviewActionId_key` ON `Measure`(`employeeReviewActionId`);
CREATE INDEX `Measure_sjaId_idx` ON `Measure`(`sjaId`);
CREATE INDEX `Measure_managementReviewId_idx` ON `Measure`(`managementReviewId`);

ALTER TABLE `Measure`
  ADD CONSTRAINT `Measure_sjaId_fkey`
  FOREIGN KEY (`sjaId`) REFERENCES `SjaAnalysis`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `Measure`
  ADD CONSTRAINT `Measure_auditFindingId_fkey`
  FOREIGN KEY (`auditFindingId`) REFERENCES `AuditFinding`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `Measure`
  ADD CONSTRAINT `Measure_employeeReviewActionId_fkey`
  FOREIGN KEY (`employeeReviewActionId`) REFERENCES `EmployeeReviewAction`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `Measure`
  ADD CONSTRAINT `Measure_managementReviewId_fkey`
  FOREIGN KEY (`managementReviewId`) REFERENCES `ManagementReview`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
