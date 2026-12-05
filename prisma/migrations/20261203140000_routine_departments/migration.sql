-- Rutiner kan gjelde utvalgte avdelinger.
-- IK-HMS § 5 og AML § 3-1: kravene følger arbeidet som utføres.
-- Ingen rader på en rutine betyr at den gjelder hele virksomheten.

CREATE TABLE `RoutineDepartment` (
  `id` VARCHAR(191) NOT NULL,
  `routineId` VARCHAR(191) NOT NULL,
  `departmentId` VARCHAR(191) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`),
  UNIQUE INDEX `RoutineDepartment_routineId_departmentId_key` (`routineId`, `departmentId`),
  INDEX `RoutineDepartment_departmentId_idx` (`departmentId`),
  CONSTRAINT `RoutineDepartment_routineId_fkey`
    FOREIGN KEY (`routineId`) REFERENCES `Routine`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `RoutineDepartment_departmentId_fkey`
    FOREIGN KEY (`departmentId`) REFERENCES `Department`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
