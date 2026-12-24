-- Apply once to the original Epic schema, before deploying people-based epics.
CREATE TABLE `EpicAssignee` (
  `epicId` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  PRIMARY KEY (`epicId`, `userId`),
  INDEX `EpicAssignee_userId_idx` (`userId`),
  CONSTRAINT `EpicAssignee_epicId_fkey` FOREIGN KEY (`epicId`) REFERENCES `Epic`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `EpicAssignee_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Snapshot former membership once. Future team changes won't affect assignments.
INSERT INTO `EpicAssignee` (`epicId`, `userId`)
SELECT e.id, u.id FROM `Epic` e JOIN `User` u ON u.teamId = e.teamId
UNION ALL
SELECT id, createdById FROM `Epic` WHERE teamId IS NULL AND createdById IS NOT NULL;

ALTER TABLE `Epic`
  DROP FOREIGN KEY `Epic_teamId_fkey`,
  DROP INDEX `Epic_teamId_name_key`,
  DROP COLUMN `teamId`;
