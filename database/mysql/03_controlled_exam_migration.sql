USE rsr_tech_exam;

ALTER TABLE examinations
  ADD COLUMN is_master_exam TINYINT(1) NOT NULL DEFAULT 0 AFTER is_practice,
  ADD COLUMN published_snapshot_json JSON NULL AFTER instructions,
  ADD COLUMN require_fullscreen TINYINT(1) NOT NULL DEFAULT 1 AFTER randomize_options,
  ADD COLUMN require_camera TINYINT(1) NOT NULL DEFAULT 0 AFTER require_fullscreen,
  ADD COLUMN require_microphone TINYINT(1) NOT NULL DEFAULT 0 AFTER require_camera,
  ADD COLUMN require_screenshare TINYINT(1) NOT NULL DEFAULT 0 AFTER require_microphone,
  ADD COLUMN max_violations INT NOT NULL DEFAULT 5 AFTER require_screenshare,
  ADD COLUMN auto_submit_on_violation TINYINT(1) NOT NULL DEFAULT 0 AFTER max_violations,
  ADD COLUMN allow_previous TINYINT(1) NOT NULL DEFAULT 1 AFTER auto_submit_on_violation;

CREATE TABLE IF NOT EXISTS student_roster_imports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  filename VARCHAR(255) NOT NULL,
  uploaded_by INT NOT NULL,
  total_rows INT NOT NULL DEFAULT 0,
  total_student_slots INT NOT NULL DEFAULT 0,
  imported_count INT NOT NULL DEFAULT 0,
  duplicate_count INT NOT NULL DEFAULT 0,
  flagged_count INT NOT NULL DEFAULT 0,
  report_json JSON NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sri_user FOREIGN KEY (uploaded_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS exam_checkins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  examination_id INT NOT NULL,
  student_id INT NOT NULL,
  exam_stage ENUM('waiting', 'verifying', 'precheck', 'ready', 'attempting', 'submitted', 'disconnected', 'flagged') NOT NULL DEFAULT 'waiting',
  verified_at DATETIME NULL,
  instructions_accepted_at DATETIME NULL,
  instruction_version VARCHAR(40) NOT NULL DEFAULT 'v1.0',
  permission_status VARCHAR(60) NOT NULL DEFAULT 'pending',
  env_checks_json JSON NULL,
  violation_count INT NOT NULL DEFAULT 0,
  last_heartbeat_at DATETIME NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_checkin_exam_student (examination_id, student_id),
  CONSTRAINT fk_ec_exam FOREIGN KEY (examination_id) REFERENCES examinations(id) ON DELETE CASCADE,
  CONSTRAINT fk_ec_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS exam_violations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  attempt_id INT NULL,
  examination_id INT NOT NULL,
  student_id INT NOT NULL,
  event_type VARCHAR(80) NOT NULL,
  violation_number INT NOT NULL DEFAULT 1,
  details_json JSON NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_ev_exam_student (examination_id, student_id),
  CONSTRAINT fk_ev_exam FOREIGN KEY (examination_id) REFERENCES examinations(id) ON DELETE CASCADE,
  CONSTRAINT fk_ev_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
