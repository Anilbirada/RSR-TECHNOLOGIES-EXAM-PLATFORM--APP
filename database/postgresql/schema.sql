-- RSR TECH EXAM - PostgreSQL Analytics & Reporting Schema
-- Database: rsr_tech_analytics

CREATE TABLE IF NOT EXISTS fact_exam_results (
  attempt_id BIGINT PRIMARY KEY,
  examination_id BIGINT NOT NULL,
  examination_title VARCHAR(200) NOT NULL,
  student_id BIGINT NOT NULL,
  student_name VARCHAR(150) NOT NULL,
  institution_id BIGINT NULL,
  institution_name VARCHAR(180) NULL,
  department_id BIGINT NULL,
  department_name VARCHAR(150) NULL,
  batch_id BIGINT NULL,
  batch_name VARCHAR(120) NULL,
  category_id BIGINT NOT NULL,
  category_name VARCHAR(80) NOT NULL,
  total_questions INT NOT NULL,
  attempted_count INT NOT NULL,
  correct_count INT NOT NULL,
  incorrect_count INT NOT NULL,
  obtained_marks NUMERIC(8,2) NOT NULL,
  total_marks NUMERIC(8,2) NOT NULL,
  percentage NUMERIC(5,2) NOT NULL,
  accuracy_percentage NUMERIC(5,2) NOT NULL,
  passed BOOLEAN NOT NULL,
  time_consumed_seconds INT NOT NULL,
  submitted_at TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_fer_student ON fact_exam_results(student_id);
CREATE INDEX IF NOT EXISTS idx_fer_inst ON fact_exam_results(institution_id);
CREATE INDEX IF NOT EXISTS idx_fer_cat ON fact_exam_results(category_name);
CREATE INDEX IF NOT EXISTS idx_fer_batch ON fact_exam_results(batch_id);
CREATE INDEX IF NOT EXISTS idx_fer_submitted ON fact_exam_results(submitted_at);

CREATE TABLE IF NOT EXISTS fact_topic_responses (
  id BIGSERIAL PRIMARY KEY,
  attempt_id BIGINT NOT NULL REFERENCES fact_exam_results(attempt_id) ON DELETE CASCADE,
  student_id BIGINT NOT NULL,
  institution_id BIGINT NULL,
  category_name VARCHAR(80) NOT NULL,
  topic_name VARCHAR(120) NOT NULL,
  difficulty VARCHAR(30) NOT NULL,
  is_correct BOOLEAN NOT NULL,
  marks_awarded NUMERIC(6,2) NOT NULL,
  submitted_at TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ftr_student ON fact_topic_responses(student_id);
CREATE INDEX IF NOT EXISTS idx_ftr_topic ON fact_topic_responses(category_name, topic_name);
CREATE INDEX IF NOT EXISTS idx_ftr_diff ON fact_topic_responses(difficulty);

CREATE TABLE IF NOT EXISTS agg_language_performance (
  institution_id BIGINT NOT NULL DEFAULT 0,
  category_name VARCHAR(80) NOT NULL,
  total_attempts INT NOT NULL DEFAULT 0,
  passed_attempts INT NOT NULL DEFAULT 0,
  avg_percentage NUMERIC(5,2) NOT NULL DEFAULT 0,
  avg_accuracy NUMERIC(5,2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  PRIMARY KEY (institution_id, category_name)
);

CREATE TABLE IF NOT EXISTS agg_topic_performance (
  institution_id BIGINT NOT NULL DEFAULT 0,
  category_name VARCHAR(80) NOT NULL,
  topic_name VARCHAR(120) NOT NULL,
  total_responses INT NOT NULL DEFAULT 0,
  correct_responses INT NOT NULL DEFAULT 0,
  accuracy_percentage NUMERIC(5,2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  PRIMARY KEY (institution_id, category_name, topic_name)
);

CREATE TABLE IF NOT EXISTS sync_watermarks (
  source_name VARCHAR(60) PRIMARY KEY,
  last_attempt_id BIGINT NOT NULL DEFAULT 0,
  last_synced_at TIMESTAMP NOT NULL DEFAULT NOW()
);
