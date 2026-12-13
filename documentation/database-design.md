# Database Design – MySQL & PostgreSQL

## 1. MySQL Transactional Schema (`rsr_tech_exam`)

### Core Identity & Organization
- `roles` (`id`, `name`, `description`) — `super_admin`, `institution_admin`, `mentor`, `student`
- `institutions` (`id`, `name`, `code`, `email`, `phone`, `address`, `subscription_plan`, `max_students`, `is_active`, `created_at`)
- `departments` (`id`, `institution_id`, `name`, `code`, `created_at`)
- `batches` (`id`, `institution_id`, `department_id`, `name`, `academic_year`, `created_at`)
- `users` (`id`, `role_id`, `institution_id`, `department_id`, `batch_id`, `full_name`, `email`, `password_hash`, `phone`, `avatar_url`, `is_active`, `last_login_at`, `created_at`)
- `mentor_assignments` (`id`, `mentor_id`, `student_id`, `batch_id`, `assigned_at`)

### Programming Categories & Question Bank
- `programming_categories` (`id`, `name`, `slug`, `description`, `icon`, `is_active`)
  - 8 Categories: `HTML5`, `CSS3`, `JavaScript`, `PHP`, `React.js`, `Express.js`, `MySQL`, `PostgreSQL`
- `topics` (`id`, `category_id`, `name`, `slug`)
- `questions` (`id`, `category_id`, `topic_id`, `institution_id`, `created_by`, `difficulty`, `question_format`, `title`, `statement`, `code_snippet`, `image_url`, `explanation`, `marks`, `negative_marks`, `tags`, `is_active`, `created_at`, `updated_at`)
  - `difficulty`: `Beginner`, `Intermediate`, `Advanced`, `Expert`
  - `question_format`: `single_choice`, `multiple_choice`, `code_output`, `fill_concept`, `scenario`, `error_identification`, `sql_query`
- `question_options` (`id`, `question_id`, `option_label`, `option_text`, `is_correct`, `sort_order`)

### Examinations & Live Attempts
- `examination_templates` (`id`, `name`, `category_id`, `description`, `default_duration_minutes`, `default_total_questions`, `default_passing_percentage`, `config_json`)
- `examinations` (`id`, `institution_id`, `created_by`, `category_id`, `template_id`, `title`, `description`, `instructions`, `difficulty_filter`, `total_questions`, `duration_minutes`, `total_marks`, `passing_marks`, `negative_marking_enabled`, `randomize_questions`, `randomize_options`, `attempt_limit`, `instant_result`, `show_explanations`, `certificate_enabled`, `certificate_min_percentage`, `is_practice`, `status`, `start_time`, `end_time`, `created_at`)
- `examination_questions` (`id`, `examination_id`, `question_id`, `sort_order`, `marks_override`)
- `examination_assignments` (`id`, `examination_id`, `student_id`, `batch_id`, `department_id`, `assigned_by`, `assigned_at`)
- `exam_attempts` (`id`, `examination_id`, `student_id`, `attempt_number`, `status`, `question_order_json`, `started_at`, `expires_at`, `submitted_at`, `time_consumed_seconds`, `total_questions`, `attempted_count`, `correct_count`, `incorrect_count`, `obtained_marks`, `total_marks`, `percentage`, `passed`, `ip_address`, `user_agent`)
- `exam_answers` (`id`, `attempt_id`, `question_id`, `selected_option_ids_json`, `is_marked_review`, `is_visited`, `is_correct`, `marks_awarded`, `updated_at`)
- `exam_activity_logs` (`id`, `attempt_id`, `event_type`, `details_json`, `created_at`)

### Certificates, Notifications, Audit & Sync
- `certificates` (`id`, `attempt_id`, `student_id`, `examination_id`, `institution_id`, `category_id`, `certificate_number`, `verification_id`, `obtained_marks`, `total_marks`, `percentage`, `issued_at`)
- `notifications` (`id`, `user_id`, `type`, `title`, `message`, `link`, `is_read`, `created_at`)
- `audit_logs` (`id`, `user_id`, `action`, `entity_type`, `entity_id`, `ip_address`, `details_json`, `created_at`)
- `analytics_sync_outbox` (`id`, `attempt_id`, `payload_json`, `status`, `attempts`, `last_error`, `created_at`, `synced_at`)
- `password_resets` (`id`, `user_id`, `token_hash`, `expires_at`, `used_at`, `created_at`)
- `platform_settings` (`setting_key`, `setting_value`, `updated_at`)

## 2. PostgreSQL Analytics Schema (`rsr_tech_analytics`)
- `fact_exam_results`: One row per submitted attempt with `attempt_id`, `examination_id`, `student_id`, `institution_id`, `department_id`, `batch_id`, `mentor_id`, `category_id`, `category_name`, `obtained_marks`, `total_marks`, `percentage`, `passed`, `accuracy_percentage`, `time_consumed_seconds`, `submitted_at`.
- `fact_topic_responses`: Per-question/topic outcome for each submitted attempt (`attempt_id`, `student_id`, `category_name`, `topic_name`, `difficulty`, `is_correct`, `marks_awarded`, `submitted_at`).
- `agg_language_performance`: Materialized/upserted summary by `institution_id` + `category_name`.
- `agg_topic_performance`: Upserted summary by `institution_id` + `category_name` + `topic_name` (powers weak-topic detection).
- `agg_batch_performance`: Upserted summary by `institution_id` + `batch_id`.
- `agg_department_performance`: Upserted summary by `institution_id` + `department_id`.
- `sync_watermarks`: Tracks last synced `attempt_id` and reconciliation timestamps.
