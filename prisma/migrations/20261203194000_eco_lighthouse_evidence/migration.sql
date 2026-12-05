-- Bevis for et Miljøfyrtårn-kriterium peker på en registrering i HMS Nova.
ALTER TABLE `EcoLighthouseItem`
  ADD COLUMN `evidenceKind` VARCHAR(32) NULL,
  ADD COLUMN `evidenceId` VARCHAR(191) NULL;
