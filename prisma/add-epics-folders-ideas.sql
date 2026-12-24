-- Run once before deploying. MySQL numbers existing tasks during this ALTER.
ALTER TABLE `Task` ADD COLUMN `epicId` VARCHAR(191) NULL,
    ADD COLUMN `number` INTEGER NOT NULL AUTO_INCREMENT,
    ADD UNIQUE INDEX `Task_number_key` (`number`);

-- AlterTable
ALTER TABLE `Documentation` ADD COLUMN `folderId` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `Idea` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` TEXT NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'proposed',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `authorId` VARCHAR(191) NULL,
    `teamId` VARCHAR(191) NULL,

    INDEX `Idea_authorId_updatedAt_idx`(`authorId`, `updatedAt`),
    INDEX `Idea_teamId_updatedAt_idx`(`teamId`, `updatedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Epic` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `teamId` VARCHAR(191) NULL,

    INDEX `Epic_createdById_idx`(`createdById`),
    UNIQUE INDEX `Epic_teamId_name_key`(`teamId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DocumentFolder` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `ownerId` VARCHAR(191) NOT NULL,
    `parentId` VARCHAR(191) NULL,

    INDEX `DocumentFolder_parentId_idx`(`parentId`),
    UNIQUE INDEX `DocumentFolder_ownerId_parentId_name_key`(`ownerId`, `parentId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `Task_epicId_idx` ON `Task`(`epicId`);

-- CreateIndex
CREATE INDEX `Documentation_folderId_idx` ON `Documentation`(`folderId`);

-- AddForeignKey
ALTER TABLE `Idea` ADD CONSTRAINT `Idea_authorId_fkey` FOREIGN KEY (`authorId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Idea` ADD CONSTRAINT `Idea_teamId_fkey` FOREIGN KEY (`teamId`) REFERENCES `Team`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Epic` ADD CONSTRAINT `Epic_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Epic` ADD CONSTRAINT `Epic_teamId_fkey` FOREIGN KEY (`teamId`) REFERENCES `Team`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Task` ADD CONSTRAINT `Task_epicId_fkey` FOREIGN KEY (`epicId`) REFERENCES `Epic`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentFolder` ADD CONSTRAINT `DocumentFolder_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentFolder` ADD CONSTRAINT `DocumentFolder_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `DocumentFolder`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Documentation` ADD CONSTRAINT `Documentation_folderId_fkey` FOREIGN KEY (`folderId`) REFERENCES `DocumentFolder`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
