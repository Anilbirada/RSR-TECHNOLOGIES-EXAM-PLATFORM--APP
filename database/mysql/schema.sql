-- RSR TECH EXAM - MySQL 8.0 Primary Transactional Schema
-- Database: rsr_tech_exam

CREATE DATABASE IF NOT EXISTS rsr_tech_exam
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE rsr_tech_exam;

CREATE TABLE IF NOT EXISTS roles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE,
  description VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS institutions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(180) NOT NULL,
  code VARCHAR(40) NOT NULL UNIQUE,
  email VARCHAR(180) NOT NULL,
  phone VARCHAR(40) NULL,
  address TEXT NULL,
  subscription_plan ENUM('starter', 'professional', 'enterprise') NOT NULL DEFAULT 'professional',
  max_students INT NOT NULL DEFAULT 1000,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS departments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  institution_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  code VARCHAR(40) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_dept_inst_code (institution_id, code),
  CONSTRAINT fk_dept_inst FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS batches (
  id INT AUTO_INCREMENT PRIMARY KEY,
  institution_id INT NOT NULL,
  department_id INT NULL,
  name VARCHAR(120) NOT NULL,
  academic_year VARCHAR(30) NOT NULL DEFAULT '2026-2027',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_batch_inst_name (institution_id, name),
  CONSTRAINT fk_batch_inst FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE CASCADE,
  CONSTRAINT fk_batch_dept FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  role_id INT NOT NULL,
  institution_id INT NULL,
  department_id INT NULL,
  batch_id INT NULL,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(180) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(40) NULL,
  registration_number VARCHAR(80) NULL,
  bio TEXT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role_id),
  INDEX idx_users_inst (institution_id),
  INDEX idx_users_batch (batch_id),
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id),
  CONSTRAINT fk_users_inst FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE SET NULL,
  CONSTRAINT fk_users_dept FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL,
  CONSTRAINT fk_users_batch FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS mentor_assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  mentor_id INT NOT NULL,
  student_id INT NULL,
  batch_id INT NULL,
  assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_mentor_student (mentor_id, student_id),
  INDEX idx_ma_batch (batch_id),
  CONSTRAINT fk_ma_mentor FOREIGN KEY (mentor_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ma_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ma_batch FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS programming_categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  slug VARCHAR(80) NOT NULL UNIQUE,
  description VARCHAR(255) NOT NULL,
  icon VARCHAR(50) NOT NULL DEFAULT 'code',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS topics (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category_id INT NOT NULL,
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(120) NOT NULL,
  UNIQUE KEY uq_topic_cat_slug (category_id, slug),
  CONSTRAINT fk_topic_cat FOREIGN KEY (category_id) REFERENCES programming_categories(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS questions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category_id INT NOT NULL,
  topic_id INT NOT NULL,
  institution_id INT NULL,
  created_by INT NOT NULL,
  difficulty ENUM('Beginner', 'Intermediate', 'Advanced', 'Expert') NOT NULL DEFAULT 'Intermediate',
  question_format ENUM(
    'single_choice',
    'multiple_choice',
    'code_output',
    'fill_concept',
    'scenario',
    'error_identification',
    'sql_query'
  ) NOT NULL DEFAULT 'single_choice',
  title VARCHAR(255) NOT NULL,
  statement TEXT NOT NULL,
  code_snippet TEXT NULL,
  image_url VARCHAR(500) NULL,
  explanation TEXT NOT NULL,
  marks DECIMAL(6,2) NOT NULL DEFAULT 2.00,
  negative_marks DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  tags VARCHAR(255) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_q_cat_diff (category_id, difficulty),
  INDEX idx_q_topic (topic_id),
  INDEX idx_q_inst (institution_id),
  CONSTRAINT fk_q_cat FOREIGN KEY (category_id) REFERENCES programming_categories(id),
  CONSTRAINT fk_q_topic FOREIGN KEY (topic_id) REFERENCES topics(id),
  CONSTRAINT fk_q_inst FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE SET NULL,
  CONSTRAINT fk_q_creator FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS question_options (
  id INT AUTO_INCREMENT PRIMARY KEY,
  question_id INT NOT NULL,
  option_label VARCHAR(10) NOT NULL,
  option_text TEXT NOT NULL,
  is_correct TINYINT(1) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 1,
  INDEX idx_qo_question (question_id),
  CONSTRAINT fk_qo_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS examination_templates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL UNIQUE,
  category_id INT NULL,
  description TEXT NOT NULL,
  default_duration_minutes INT NOT NULL DEFAULT 45,
  default_total_questions INT NOT NULL DEFAULT 20,
  default_passing_percentage DECIMAL(5,2) NOT NULL DEFAULT 60.00,
  config_json JSON NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tpl_cat FOREIGN KEY (category_id) REFERENCES programming_categories(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS examinations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  institution_id INT NULL,
  created_by INT NOT NULL,
  category_id INT NOT NULL,
  template_id INT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NULL,
  instructions TEXT NULL,
  difficulty_filter ENUM('All', 'Beginner', 'Intermediate', 'Advanced', 'Expert') NOT NULL DEFAULT 'All',
  total_questions INT NOT NULL,
  duration_minutes INT NOT NULL,
  total_marks DECIMAL(8,2) NOT NULL,
  passing_marks DECIMAL(8,2) NOT NULL,
  negative_marking_enabled TINYINT(1) NOT NULL DEFAULT 0,
  randomize_questions TINYINT(1) NOT NULL DEFAULT 1,
  randomize_options TINYINT(1) NOT NULL DEFAULT 1,
  attempt_limit INT NOT NULL DEFAULT 1,
  instant_result TINYINT(1) NOT NULL DEFAULT 1,
  show_explanations TINYINT(1) NOT NULL DEFAULT 1,
  certificate_enabled TINYINT(1) NOT NULL DEFAULT 1,
  certificate_min_percentage DECIMAL(5,2) NOT NULL DEFAULT 60.00,
  is_practice TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('draft', 'scheduled', 'active', 'completed', 'archived') NOT NULL DEFAULT 'active',
  start_time DATETIME NULL,
  end_time DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_exam_inst (institution_id),
  INDEX idx_exam_cat (category_id),
  INDEX idx_exam_status (status),
  CONSTRAINT fk_exam_inst FOREIGN KEY (institution_id) REFERENCES institutions(id) ON DELETE SET NULL,
  CONSTRAINT fk_exam_creator FOREIGN KEY (created_by) REFERENCES users(id),
  CONSTRAINT fk_exam_cat FOREIGN KEY (category_id) REFERENCES programming_categories(id),
  CONSTRAINT fk_exam_tpl FOREIGN KEY (template_id) REFERENCES examination_templates(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS examination_questions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  examination_id INT NOT NULL,
  question_id INT NOT NULL,
  sort_order INT NOT NULL DEFAULT 1,
  marks_override DECIMAL(6,2) NULL,
  UNIQUE KEY uq_exam_question (examination_id, question_id),
  CONSTRAINT fk_eq_exam FOREIGN KEY (examination_id) REFERENCES examinations(id) ON DELETE CASCADE,
  CONSTRAINT fk_eq_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS examination_assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  examination_id INT NOT NULL,
  student_id INT NULL,
  batch_id INT NULL,
  department_id INT NULL,
  assigned_by INT NOT NULL,
  assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_ea_exam (examination_id),
  INDEX idx_ea_student (student_id),
  INDEX idx_ea_batch (batch_id),
  INDEX idx_ea_dept (department_id),
  CONSTRAINT fk_ea_exam FOREIGN KEY (examination_id) REFERENCES examinations(id) ON DELETE CASCADE,
  CONSTRAINT fk_ea_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ea_batch FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE CASCADE,
  CONSTRAINT fk_ea_dept FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE CASCADE,
  CONSTRAINT fk_ea_assigner FOREIGN KEY (assigned_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS exam_attempts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  examination_id INT NOT NULL,
  student_id INT NOT NULL,
  attempt_number INT NOT NULL DEFAULT 1,
  status ENUM('in_progress', 'submitted', 'auto_submitted') NOT NULL DEFAULT 'in_progress',
  question_order_json JSON NOT NULL,
  started_at DATETIME NOT NULL,
  expires_at DATETIME NOT NULL,
  submitted_at DATETIME NULL,
  time_consumed_seconds INT NOT NULL DEFAULT 0,
  total_questions INT NOT NULL DEFAULT 0,
  attempted_count INT NOT NULL DEFAULT 0,
  correct_count INT NOT NULL DEFAULT 0,
  incorrect_count INT NOT NULL DEFAULT 0,
  obtained_marks DECIMAL(8,2) NOT NULL DEFAULT 0.00,
  total_marks DECIMAL(8,2) NOT NULL DEFAULT 0.00,
  percentage DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  passed TINYINT(1) NOT NULL DEFAULT 0,
  ip_address VARCHAR(64) NULL,
  user_agent VARCHAR(255) NULL,
  UNIQUE KEY uq_attempt_num (examination_id, student_id, attempt_number),
  INDEX idx_att_student (student_id),
  INDEX idx_att_status (status),
  CONSTRAINT fk_att_exam FOREIGN KEY (examination_id) REFERENCES examinations(id) ON DELETE CASCADE,
  CONSTRAINT fk_att_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS exam_answers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  attempt_id INT NOT NULL,
  question_id INT NOT NULL,
  selected_option_ids_json JSON NULL,
  is_marked_review TINYINT(1) NOT NULL DEFAULT 0,
  is_visited TINYINT(1) NOT NULL DEFAULT 1,
  is_correct TINYINT(1) NULL,
  marks_awarded DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_ans_att_q (attempt_id, question_id),
  CONSTRAINT fk_ans_att FOREIGN KEY (attempt_id) REFERENCES exam_attempts(id) ON DELETE CASCADE,
  CONSTRAINT fk_ans_q FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS exam_activity_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  attempt_id INT NOT NULL,
  event_type VARCHAR(80) NOT NULL,
  details_json JSON NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_eal_attempt (attempt_id),
  CONSTRAINT fk_eal_attempt FOREIGN KEY (attempt_id) REFERENCES exam_attempts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS certificates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  attempt_id INT NOT NULL UNIQUE,
  student_id INT NOT NULL,
  examination_id INT NOT NULL,
  institution_id INT NULL,
  category_id INT NOT NULL,
  certificate_number VARCHAR(64) NOT NULL UNIQUE,
  verification_id VARCHAR(64) NOT NULL UNIQUE,
  obtained_marks DECIMAL(8,2) NOT NULL,
  total_marks DECIMAL(8,2) NOT NULL,
  percentage DECIMAL(5,2) NOT NULL,
  issued_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_cert_att FOREIGN KEY (attempt_id) REFERENCES exam_attempts(id) ON DELETE CASCADE,
  CONSTRAINT fk_cert_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_cert_exam FOREIGN KEY (examination_id) REFERENCES examinations(id) ON DELETE CASCADE,
  CONSTRAINT fk_cert_cat FOREIGN KEY (category_id) REFERENCES programming_categories(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  type VARCHAR(60) NOT NULL,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  link VARCHAR(255) NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notif_user_read (user_id, is_read),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  action VARCHAR(120) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id VARCHAR(64) NULL,
  ip_address VARCHAR(64) NULL,
  details_json JSON NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_user (user_id),
  INDEX idx_audit_action (action)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS analytics_sync_outbox (
  id INT AUTO_INCREMENT PRIMARY KEY,
  attempt_id INT NOT NULL UNIQUE,
  payload_json JSON NOT NULL,
  status ENUM('pending', 'synced', 'failed') NOT NULL DEFAULT 'pending',
  attempts INT NOT NULL DEFAULT 0,
  last_error TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  synced_at TIMESTAMP NULL,
  INDEX idx_aso_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS password_resets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  token_hash VARCHAR(255) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_pr_user (user_id),
  CONSTRAINT fk_pr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS platform_settings (
  setting_key VARCHAR(100) PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;
