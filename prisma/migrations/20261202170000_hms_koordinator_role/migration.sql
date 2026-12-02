-- HMS-koordinator: samme operative rolle som HMS-ansvarlig
-- (internkontrollforskriften § 5, arbeidsmiljøloven § 3-1).

ALTER TABLE `UserTenant`
  MODIFY `role` ENUM('ADMIN', 'HMS', 'HMS_KOORDINATOR', 'LEDER', 'HR', 'VERNEOMBUD', 'ANSATT', 'BHT', 'REVISOR', 'VARSLINGSANSVARLIG') NOT NULL;

ALTER TABLE `Tenant`
  MODIFY `azureAdAutoRole` ENUM('ADMIN', 'HMS', 'HMS_KOORDINATOR', 'LEDER', 'HR', 'VERNEOMBUD', 'ANSATT', 'BHT', 'REVISOR', 'VARSLINGSANSVARLIG') NULL;

ALTER TABLE `Tenant`
  MODIFY `constructionDailyCheckAlertRole` ENUM('ADMIN', 'HMS', 'HMS_KOORDINATOR', 'LEDER', 'HR', 'VERNEOMBUD', 'ANSATT', 'BHT', 'REVISOR', 'VARSLINGSANSVARLIG') NOT NULL DEFAULT 'HMS';
