-- Read-only. Select the application database in phpMyAdmin, then run this
-- whole file in the SQL tab. Check the database name and all 32 results.
-- The first 13 definitions come from add-performance-indexes.sql and
-- the remaining 19 from add-menu-indexes.sql. Issues appear before OK.
-- Review matches under other names before adding any indexes.

SELECT DATABASE() AS checked_database,
       CASE
         WHEN DATABASE() IS NULL THEN 'SELECT DATABASE FIRST'
         WHEN COUNT(a.index_name) = 0 THEN 'NO INDEXES VISIBLE'
         WHEN MAX(a.index_name = e.expected_index AND a.cols = e.expected_columns) = 1 THEN 'OK'
         WHEN MAX(a.index_name = e.expected_index) = 1 THEN 'DEFINITION DIFFERS'
         WHEN MAX(a.cols = e.expected_columns) = 1 THEN 'OTHER NAME'
         ELSE 'MISSING'
       END AS result,
       e.table_name, e.expected_index, e.expected_columns,
       MAX(CASE WHEN a.cols = e.expected_columns THEN a.index_name END) AS matching_index
FROM (
    SELECT 'Task' AS table_name, 'Task_status_idx' AS expected_index, 'status' AS expected_columns
    UNION ALL SELECT 'Task', 'Task_updatedAt_idx', 'updatedAt'
    UNION ALL SELECT 'Task', 'Task_completedAt_idx', 'completedAt'
    UNION ALL SELECT 'Task', 'Task_createdAt_idx', 'createdAt'
    UNION ALL SELECT 'Task', 'Task_clientWork_idx', 'clientWork'
    UNION ALL SELECT 'DailyUpdate', 'DailyUpdate_date_idx', 'date'
    UNION ALL SELECT 'DailyUpdate', 'DailyUpdate_updatedAt_idx', 'updatedAt'
    UNION ALL SELECT 'Learning', 'Learning_updatedAt_idx', 'updatedAt'
    UNION ALL SELECT 'ToolUsage', 'ToolUsage_updatedAt_idx', 'updatedAt'
    UNION ALL SELECT 'ActivityLog', 'ActivityLog_createdAt_idx', 'createdAt'
    UNION ALL SELECT 'ActivityLog', 'ActivityLog_entityType_idx', 'entityType'
    UNION ALL SELECT 'Notification', 'Notification_userId_isRead_createdAt_idx', 'userId,isRead,createdAt'
    UNION ALL SELECT 'AttendanceSession', 'AttendanceSession_checkOutTime_idx', 'checkOutTime'
    UNION ALL SELECT 'Task', 'Task_status_updatedAt_idx', 'status,updatedAt'
    UNION ALL SELECT 'Task', 'Task_assignedToId_status_updatedAt_idx', 'assignedToId,status,updatedAt'
    UNION ALL SELECT 'Task', 'Task_teamId_status_updatedAt_idx', 'teamId,status,updatedAt'
    UNION ALL SELECT 'Task', 'Task_assignedToId_createdAt_idx', 'assignedToId,createdAt'
    UNION ALL SELECT 'Task', 'Task_teamId_createdAt_idx', 'teamId,createdAt'
    UNION ALL SELECT 'Task', 'Task_clientId_completedAt_idx', 'clientId,completedAt'
    UNION ALL SELECT 'TaskTimeLog', 'TaskTimeLog_taskId_date_idx', 'taskId,date'
    UNION ALL SELECT 'TaskTimeLog', 'TaskTimeLog_userId_date_idx', 'userId,date'
    UNION ALL SELECT 'DailyUpdate', 'DailyUpdate_userId_date_idx', 'userId,date'
    UNION ALL SELECT 'Learning', 'Learning_createdAt_idx', 'createdAt'
    UNION ALL SELECT 'Learning', 'Learning_userId_createdAt_idx', 'userId,createdAt'
    UNION ALL SELECT 'ToolUsage', 'ToolUsage_date_idx', 'date'
    UNION ALL SELECT 'ToolUsage', 'ToolUsage_userId_date_idx', 'userId,date'
    UNION ALL SELECT 'ResearchDocument', 'ResearchDocument_createdAt_idx', 'createdAt'
    UNION ALL SELECT 'ResearchDocument', 'ResearchDocument_userId_createdAt_idx', 'userId,createdAt'
    UNION ALL SELECT 'ActivityLog', 'ActivityLog_userId_createdAt_idx', 'userId,createdAt'
    UNION ALL SELECT 'Notification', 'Notification_userId_type_isRead_createdAt_idx', 'userId,type,isRead,createdAt'
    UNION ALL SELECT 'FeedbackSubmission', 'FeedbackSubmission_createdAt_idx', 'createdAt'
    UNION ALL SELECT 'FeedbackSubmission', 'FeedbackSubmission_userId_createdAt_idx', 'userId,createdAt'
) AS e
LEFT JOIN (
    SELECT TABLE_NAME, INDEX_NAME,
           GROUP_CONCAT(
             CASE WHEN SUB_PART IS NULL AND COLLATION = 'A'
                       AND INDEX_TYPE = 'BTREE' AND NON_UNIQUE = 1
                  THEN COALESCE(COLUMN_NAME, '?') ELSE '?' END
             ORDER BY SEQ_IN_INDEX SEPARATOR ','
           ) AS cols
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
    GROUP BY TABLE_NAME, INDEX_NAME
) AS a ON a.table_name = e.table_name
GROUP BY e.table_name, e.expected_index, e.expected_columns
ORDER BY MAX(a.index_name = e.expected_index AND a.cols = e.expected_columns),
         e.table_name, e.expected_index;
