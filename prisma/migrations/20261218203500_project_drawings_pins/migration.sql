-- Prosjekttegninger, revisjoner og punktmarkering.
-- IK-HMS § 5: dokumentert oppfølging av hvor avvik og risiko gjelder.
-- AML § 3-1: systematisk HMS per arbeidssted/prosjekt.

ALTER TABLE `Checklist`
  ADD COLUMN `requiresDrawing` BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE `ChecklistRun`
  ADD COLUMN `drawingId` VARCHAR(191) NULL,
  ADD COLUMN `drawingRevisionId` VARCHAR(191) NULL;

ALTER TABLE `ChecklistAnswer`
  ADD COLUMN `severity` INTEGER NULL,
  ADD COLUMN `location` VARCHAR(191) NULL;

ALTER TABLE `Inspection`
  ADD COLUMN `drawingId` VARCHAR(191) NULL,
  ADD COLUMN `drawingRevisionId` VARCHAR(191) NULL;

CREATE TABLE `ProjectDrawing` (
  `id` VARCHAR(191) NOT NULL,
  `tenantId` VARCHAR(191) NOT NULL,
  `projectId` VARCHAR(191) NOT NULL,
  `drawingNumber` VARCHAR(191) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `discipline` VARCHAR(191) NULL,
  `currentRevisionId` VARCHAR(191) NULL,
  `createdById` VARCHAR(191) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,

  UNIQUE INDEX `ProjectDrawing_currentRevisionId_key`(`currentRevisionId`),
  UNIQUE INDEX `ProjectDrawing_projectId_drawingNumber_key`(`projectId`, `drawingNumber`),
  INDEX `ProjectDrawing_tenantId_idx`(`tenantId`),
  INDEX `ProjectDrawing_projectId_idx`(`projectId`),
  INDEX `ProjectDrawing_createdById_idx`(`createdById`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ProjectDrawingRevision` (
  `id` VARCHAR(191) NOT NULL,
  `drawingId` VARCHAR(191) NOT NULL,
  `tenantId` VARCHAR(191) NOT NULL,
  `revision` VARCHAR(191) NOT NULL,
  `revisionDate` DATETIME(3) NULL,
  `fileKey` TEXT NOT NULL,
  `mimeType` VARCHAR(191) NOT NULL,
  `previewKeys` JSON NOT NULL,
  `pageCount` INTEGER NOT NULL DEFAULT 1,
  `uploadedById` VARCHAR(191) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  UNIQUE INDEX `ProjectDrawingRevision_drawingId_revision_key`(`drawingId`, `revision`),
  INDEX `ProjectDrawingRevision_tenantId_idx`(`tenantId`),
  INDEX `ProjectDrawingRevision_drawingId_idx`(`drawingId`),
  INDEX `ProjectDrawingRevision_uploadedById_idx`(`uploadedById`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `DrawingPin` (
  `id` VARCHAR(191) NOT NULL,
  `tenantId` VARCHAR(191) NOT NULL,
  `revisionId` VARCHAR(191) NOT NULL,
  `pageNumber` INTEGER NOT NULL DEFAULT 1,
  `x` DOUBLE NOT NULL,
  `y` DOUBLE NOT NULL,
  `sourceType` ENUM('CHECKLIST_ANSWER', 'INSPECTION_FINDING', 'INCIDENT', 'RISK') NOT NULL,
  `sourceId` VARCHAR(191) NOT NULL,
  `incidentId` VARCHAR(191) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  INDEX `DrawingPin_tenantId_idx`(`tenantId`),
  INDEX `DrawingPin_revisionId_idx`(`revisionId`),
  INDEX `DrawingPin_sourceType_sourceId_idx`(`sourceType`, `sourceId`),
  INDEX `DrawingPin_incidentId_idx`(`incidentId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE INDEX `ChecklistRun_drawingId_idx` ON `ChecklistRun`(`drawingId`);
CREATE INDEX `ChecklistRun_drawingRevisionId_idx` ON `ChecklistRun`(`drawingRevisionId`);
CREATE INDEX `Inspection_drawingId_idx` ON `Inspection`(`drawingId`);
CREATE INDEX `Inspection_drawingRevisionId_idx` ON `Inspection`(`drawingRevisionId`);

ALTER TABLE `ProjectDrawing`
  ADD CONSTRAINT `ProjectDrawing_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `ProjectDrawing_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `ProjectDrawing_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `ProjectDrawingRevision`
  ADD CONSTRAINT `ProjectDrawingRevision_drawingId_fkey` FOREIGN KEY (`drawingId`) REFERENCES `ProjectDrawing`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `ProjectDrawingRevision_uploadedById_fkey` FOREIGN KEY (`uploadedById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `ProjectDrawing`
  ADD CONSTRAINT `ProjectDrawing_currentRevisionId_fkey` FOREIGN KEY (`currentRevisionId`) REFERENCES `ProjectDrawingRevision`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `DrawingPin`
  ADD CONSTRAINT `DrawingPin_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `DrawingPin_revisionId_fkey` FOREIGN KEY (`revisionId`) REFERENCES `ProjectDrawingRevision`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `DrawingPin_incidentId_fkey` FOREIGN KEY (`incidentId`) REFERENCES `Incident`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `ChecklistRun`
  ADD CONSTRAINT `ChecklistRun_drawingId_fkey` FOREIGN KEY (`drawingId`) REFERENCES `ProjectDrawing`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `ChecklistRun_drawingRevisionId_fkey` FOREIGN KEY (`drawingRevisionId`) REFERENCES `ProjectDrawingRevision`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `Inspection`
  ADD CONSTRAINT `Inspection_drawingId_fkey` FOREIGN KEY (`drawingId`) REFERENCES `ProjectDrawing`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `Inspection_drawingRevisionId_fkey` FOREIGN KEY (`drawingRevisionId`) REFERENCES `ProjectDrawingRevision`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
