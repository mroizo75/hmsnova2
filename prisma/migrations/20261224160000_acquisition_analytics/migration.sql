-- Førsteparts anskaffelse: besøk, kundereise og Search Console-cache.
-- GDPR art. 6.1.f. IP lagres ikke.

CREATE TABLE `AcquisitionVisitor` (
  `id` VARCHAR(191) NOT NULL,
  `cookieId` VARCHAR(191) NULL,
  `fingerprint` VARCHAR(191) NOT NULL,
  `firstSeenAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `lastSeenAt` DATETIME(3) NOT NULL,
  `landingPath` VARCHAR(500) NOT NULL,
  `landingQuery` TEXT NULL,
  `referrerUrl` TEXT NULL,
  `referrerHost` VARCHAR(255) NULL,
  `channel` VARCHAR(64) NOT NULL,
  `source` VARCHAR(128) NOT NULL,
  `medium` VARCHAR(128) NULL,
  `campaign` VARCHAR(191) NULL,
  `term` VARCHAR(191) NULL,
  `content` VARCHAR(191) NULL,
  `gclid` VARCHAR(191) NULL,
  `fbclid` VARCHAR(191) NULL,
  `msclkid` VARCHAR(191) NULL,
  `device` VARCHAR(32) NOT NULL,
  `country` VARCHAR(8) NULL,
  `pageViewCount` INTEGER NOT NULL DEFAULT 0,
  `convertedAt` DATETIME(3) NULL,
  `tenantId` VARCHAR(191) NULL,
  UNIQUE INDEX `AcquisitionVisitor_cookieId_key`(`cookieId`),
  UNIQUE INDEX `AcquisitionVisitor_tenantId_key`(`tenantId`),
  INDEX `AcquisitionVisitor_fingerprint_idx`(`fingerprint`),
  INDEX `AcquisitionVisitor_firstSeenAt_idx`(`firstSeenAt`),
  INDEX `AcquisitionVisitor_lastSeenAt_idx`(`lastSeenAt`),
  INDEX `AcquisitionVisitor_channel_idx`(`channel`),
  INDEX `AcquisitionVisitor_convertedAt_idx`(`convertedAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `AcquisitionSession` (
  `id` VARCHAR(191) NOT NULL,
  `visitorId` VARCHAR(191) NOT NULL,
  `startedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `lastSeenAt` DATETIME(3) NOT NULL,
  `landingPath` VARCHAR(500) NOT NULL,
  `referrerHost` VARCHAR(255) NULL,
  `channel` VARCHAR(64) NOT NULL,
  `source` VARCHAR(128) NOT NULL,
  `medium` VARCHAR(128) NULL,
  `campaign` VARCHAR(191) NULL,
  `device` VARCHAR(32) NOT NULL,
  `pageViewCount` INTEGER NOT NULL DEFAULT 0,
  INDEX `AcquisitionSession_visitorId_idx`(`visitorId`),
  INDEX `AcquisitionSession_startedAt_idx`(`startedAt`),
  INDEX `AcquisitionSession_channel_idx`(`channel`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `AcquisitionPageView` (
  `id` VARCHAR(191) NOT NULL,
  `visitorId` VARCHAR(191) NOT NULL,
  `sessionId` VARCHAR(191) NOT NULL,
  `path` VARCHAR(500) NOT NULL,
  `query` TEXT NULL,
  `title` VARCHAR(255) NULL,
  `viewedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `AcquisitionPageView_viewedAt_idx`(`viewedAt`),
  INDEX `AcquisitionPageView_path_idx`(`path`),
  INDEX `AcquisitionPageView_visitorId_idx`(`visitorId`),
  INDEX `AcquisitionPageView_sessionId_idx`(`sessionId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `TenantAcquisition` (
  `id` VARCHAR(191) NOT NULL,
  `tenantId` VARCHAR(191) NOT NULL,
  `visitorId` VARCHAR(191) NULL,
  `firstTouchChannel` VARCHAR(64) NOT NULL,
  `firstTouchSource` VARCHAR(128) NOT NULL,
  `firstTouchMedium` VARCHAR(128) NULL,
  `firstTouchCampaign` VARCHAR(191) NULL,
  `firstTouchTerm` VARCHAR(191) NULL,
  `firstTouchLanding` VARCHAR(500) NULL,
  `firstTouchReferrer` TEXT NULL,
  `lastTouchChannel` VARCHAR(64) NOT NULL,
  `lastTouchSource` VARCHAR(128) NOT NULL,
  `lastTouchMedium` VARCHAR(128) NULL,
  `lastTouchCampaign` VARCHAR(191) NULL,
  `lastTouchLanding` VARCHAR(500) NULL,
  `lastTouchReferrer` TEXT NULL,
  `registrationPath` VARCHAR(500) NULL,
  `registrationSource` VARCHAR(64) NULL,
  `device` VARCHAR(32) NULL,
  `country` VARCHAR(8) NULL,
  `pageViewsBefore` INTEGER NOT NULL DEFAULT 0,
  `sessionsBefore` INTEGER NOT NULL DEFAULT 0,
  `firstSeenAt` DATETIME(3) NULL,
  `convertedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `attributionQuality` VARCHAR(32) NOT NULL,
  UNIQUE INDEX `TenantAcquisition_tenantId_key`(`tenantId`),
  INDEX `TenantAcquisition_convertedAt_idx`(`convertedAt`),
  INDEX `TenantAcquisition_firstTouchChannel_idx`(`firstTouchChannel`),
  INDEX `TenantAcquisition_lastTouchChannel_idx`(`lastTouchChannel`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `SearchConsoleCache` (
  `id` VARCHAR(191) NOT NULL,
  `cacheKey` VARCHAR(191) NOT NULL,
  `payload` JSON NOT NULL,
  `fetchedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `SearchConsoleCache_cacheKey_key`(`cacheKey`),
  INDEX `SearchConsoleCache_fetchedAt_idx`(`fetchedAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `AcquisitionVisitor`
  ADD CONSTRAINT `AcquisitionVisitor_tenantId_fkey`
  FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `AcquisitionSession`
  ADD CONSTRAINT `AcquisitionSession_visitorId_fkey`
  FOREIGN KEY (`visitorId`) REFERENCES `AcquisitionVisitor`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `AcquisitionPageView`
  ADD CONSTRAINT `AcquisitionPageView_visitorId_fkey`
  FOREIGN KEY (`visitorId`) REFERENCES `AcquisitionVisitor`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `AcquisitionPageView`
  ADD CONSTRAINT `AcquisitionPageView_sessionId_fkey`
  FOREIGN KEY (`sessionId`) REFERENCES `AcquisitionSession`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `TenantAcquisition`
  ADD CONSTRAINT `TenantAcquisition_tenantId_fkey`
  FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;
