ALTER TABLE `Idea`
  ADD COLUMN `decisionNote` TEXT NULL,
  ADD COLUMN `taskId` VARCHAR(191) NULL;

CREATE UNIQUE INDEX `Idea_taskId_key` ON `Idea`(`taskId`);

ALTER TABLE `Idea`
  ADD CONSTRAINT `Idea_taskId_fkey` FOREIGN KEY (`taskId`) REFERENCES `Task`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

UPDATE `Idea`
SET `status` = CASE
  WHEN `status` IN ('reviewing', 'planned', 'shipped') THEN 'accepted'
  ELSE `status`
END;
