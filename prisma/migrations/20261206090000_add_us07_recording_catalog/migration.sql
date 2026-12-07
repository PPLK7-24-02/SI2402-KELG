-- Additive catalogue: existing cases, cameras and evidence are unchanged.
-- Recording timestamps are stored in UTC and displayed/searched as WIB.
CREATE TABLE `RekamanCCTV` (
    `idRekaman` VARCHAR(30) NOT NULL,
    `waktuMulai` DATETIME(3) NOT NULL,
    `waktuAkhir` DATETIME(3) NOT NULL,
    `fileUrl` VARCHAR(500) NOT NULL,
    `isSimulasi` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `cctvId` VARCHAR(191) NOT NULL,
    INDEX `RekamanCCTV_cctvId_waktuMulai_waktuAkhir_idx` (`cctvId`, `waktuMulai`, `waktuAkhir`),
    PRIMARY KEY (`idRekaman`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `RekamanCCTV` ADD CONSTRAINT `RekamanCCTV_cctvId_fkey` FOREIGN KEY (`cctvId`) REFERENCES `CCTV`(`idCCTV`) ON DELETE RESTRICT ON UPDATE CASCADE;
