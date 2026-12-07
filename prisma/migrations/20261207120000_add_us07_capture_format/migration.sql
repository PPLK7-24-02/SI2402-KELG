-- Existing synthetic MP4s remain compatible; only new capture retries use digest.
ALTER TABLE `RekamanCCTV`
  ADD COLUMN `mimeType` VARCHAR(100) NOT NULL DEFAULT 'video/mp4',
  ADD COLUMN `captureDigest` VARCHAR(64) NULL;
