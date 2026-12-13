# Database Integrity Report – MySQL & PostgreSQL

**Audit Timestamp**: 2026-12-13T10:48:00Z  

## MySQL 8.0 (`rsr_tech_exam`)
- **Total Questions**: 141 (`113` approved active, `26` unmapped review queue, `2` flagged)
- **Duplicate User Emails**: 0 (`UNIQUE` constraint enforced)
- **Orphaned Question Options**: 0 (`FOREIGN KEY ... ON DELETE CASCADE` enforced)
- **Submitted Exam Attempts**: 15
- **Pending / Failed Analytics Outbox Rows**: 0

## PostgreSQL 18 (`rsr_tech_analytics`)
- **Total `fact_exam_results` Rows**: 15 (100% parity with MySQL `submitted_attempts`)
- **Total `fact_topic_responses` Rows**: 24
- **Sync Watermark (`mysql_exam_attempts`)**: `last_attempt_id = 15`

## Conclusion
MySQL transactional integrity and PostgreSQL analytical synchronization are 100% consistent with zero orphaned or unsynced records.
