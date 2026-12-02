-- Fiken OAuth for kundens timeregistrering (ikke SaaS-faktura)

ALTER TABLE `Tenant`
  ADD COLUMN `fikenRefreshToken` TEXT NULL,
  ADD COLUMN `fikenCompanySlug` VARCHAR(191) NULL;

CREATE UNIQUE INDEX `Tenant_fikenCompanySlug_key` ON `Tenant`(`fikenCompanySlug`);
