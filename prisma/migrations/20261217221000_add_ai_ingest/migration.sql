-- Additive migration. No existing records or tables are replaced.
CREATE TABLE `ai_ingest_receipt` (
  `eventId` CHAR(36) NOT NULL,
  `payloadHash` CHAR(64) NOT NULL,
  `cctvId` VARCHAR(30) NOT NULL,
  `jenisIsyarat` VARCHAR(100) NOT NULL,
  `deteksiAIId` VARCHAR(30) NOT NULL,
  `incidentId` VARCHAR(30) NOT NULL,
  `laporanId` VARCHAR(30) NULL,
  `disposition` ENUM('CREATED','GROUPED') NOT NULL,
  `notificationCount` INTEGER UNSIGNED NOT NULL DEFAULT 0,
  `payload` JSON NOT NULL,
  `receivedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`eventId`),
  INDEX `ai_ingest_camera_time` (`cctvId`,`receivedAt`),
  INDEX `ai_ingest_cooldown` (`cctvId`,`jenisIsyarat`,`disposition`,`receivedAt`),
  INDEX `ai_ingest_incident_time` (`incidentId`,`receivedAt`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ai_incident_review` (
  `incidentId` VARCHAR(30) NOT NULL,
  `satgasId` VARCHAR(30) NOT NULL,
  `statusVerifikasi` ENUM('PENDING','TERVERIFIKASI','DITOLAK') NOT NULL,
  `catatan` TEXT NOT NULL,
  `reviewedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`incidentId`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
