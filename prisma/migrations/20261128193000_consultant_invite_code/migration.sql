-- Invitasjonskode slik at en konsulent kan sende kunden til registrering.
ALTER TABLE `CorporateGroup`
  ADD COLUMN `inviteCode` VARCHAR(191) NULL,
  ADD UNIQUE INDEX `CorporateGroup_inviteCode_key` (`inviteCode`);
