-- AlterTable
ALTER TABLE `Documentation` ADD COLUMN `visibility` ENUM('ONLY_ME', 'INTERNAL', 'PRIVATE', 'PUBLIC') NOT NULL DEFAULT 'INTERNAL';
ALTER TABLE `Documentation` ALTER COLUMN `visibility` SET DEFAULT 'ONLY_ME';

-- CreateTable
CREATE TABLE `DocumentationShare` (
    `documentationId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `canWrite` BOOLEAN NOT NULL DEFAULT false,

    INDEX `DocumentationShare_userId_idx`(`userId`),
    PRIMARY KEY (`documentationId`, `userId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_DocumentationToDocumentationImage` (
    `A` VARCHAR(191) NOT NULL,
    `B` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `_DocumentationToDocumentationImage_AB_unique`(`A`, `B`),
    INDEX `_DocumentationToDocumentationImage_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `DocumentationShare` ADD CONSTRAINT `DocumentationShare_documentationId_fkey` FOREIGN KEY (`documentationId`) REFERENCES `Documentation`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentationShare` ADD CONSTRAINT `DocumentationShare_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_DocumentationToDocumentationImage` ADD CONSTRAINT `_DocumentationToDocumentationImage_A_fkey` FOREIGN KEY (`A`) REFERENCES `Documentation`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_DocumentationToDocumentationImage` ADD CONSTRAINT `_DocumentationToDocumentationImage_B_fkey` FOREIGN KEY (`B`) REFERENCES `DocumentationImage`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Preserve embedded uploads on pre-existing pages.
INSERT INTO `_DocumentationToDocumentationImage` (A, B)
SELECT d.id, i.id FROM Documentation d JOIN DocumentationImage i
ON LOCATE(CONCAT('src="/api/documentation/images/', i.id, '"'), d.content) > 0;
