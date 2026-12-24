-- GDPR-sikker mønsterlæring: opt-in, k-anonyme snapshots og godkjente spillbøker.
ALTER TABLE `IntelligenceConsent`
  ADD COLUMN `patternLearningOptedIn` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `patternLearningOptedInAt` DATETIME(3) NULL,
  ADD COLUMN `patternLearningOptedOutAt` DATETIME(3) NULL;

ALTER TABLE `AiKnowledgeChunk`
  MODIFY `sourceType` ENUM('LEGAL_REFERENCE', 'ROUTINE_TEMPLATE', 'DOCUMENT_TEMPLATE', 'INDUSTRY_PLAYBOOK') NOT NULL;

CREATE TABLE `IndustryPatternSnapshot` (
  `id` VARCHAR(191) NOT NULL,
  `industry` VARCHAR(191) NOT NULL,
  `period` VARCHAR(191) NOT NULL,
  `tenantCount` INTEGER NOT NULL,
  `eventCount` INTEGER NOT NULL,
  `patternsJson` JSON NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,

  UNIQUE INDEX `IndustryPatternSnapshot_industry_period_key`(`industry`, `period`),
  INDEX `IndustryPatternSnapshot_industry_idx`(`industry`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `IndustryPlaybook` (
  `id` VARCHAR(191) NOT NULL,
  `industry` VARCHAR(191) NOT NULL,
  `patternKey` VARCHAR(191) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `content` TEXT NOT NULL,
  `status` ENUM('DRAFT', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'DRAFT',
  `tenantCount` INTEGER NOT NULL,
  `eventCount` INTEGER NOT NULL,
  `approvedAt` DATETIME(3) NULL,
  `approvedById` VARCHAR(191) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,

  UNIQUE INDEX `IndustryPlaybook_industry_patternKey_key`(`industry`, `patternKey`),
  INDEX `IndustryPlaybook_status_idx`(`status`),
  INDEX `IndustryPlaybook_industry_idx`(`industry`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
