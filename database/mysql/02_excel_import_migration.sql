USE rsr_tech_exam;

CREATE TABLE IF NOT EXISTS import_batches (
  id INT AUTO_INCREMENT PRIMARY KEY,
  batch_uid VARCHAR(64) NOT NULL UNIQUE,
  filename VARCHAR(255) NOT NULL,
  file_hash VARCHAR(64) NOT NULL,
  uploaded_by INT NOT NULL,
  total_worksheets INT NOT NULL DEFAULT 0,
  total_detected INT NOT NULL DEFAULT 0,
  total_valid INT NOT NULL DEFAULT 0,
  total_imported INT NOT NULL DEFAULT 0,
  total_duplicates INT NOT NULL DEFAULT 0,
  total_flagged INT NOT NULL DEFAULT 0,
  total_unmapped INT NOT NULL DEFAULT 0,
  instructions_json JSON NULL,
  validation_report_json JSON NULL,
  status ENUM('preview', 'approved', 'completed') NOT NULL DEFAULT 'completed',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ib_user FOREIGN KEY (uploaded_by) REFERENCES users(id)
) ENGINE=InnoDB;

ALTER TABLE questions
  ADD COLUMN source_question_no INT NULL AFTER id,
  ADD COLUMN import_batch_id INT NULL AFTER created_by,
  ADD COLUMN source_worksheet VARCHAR(120) NULL AFTER import_batch_id,
  ADD COLUMN source_row_number INT NULL AFTER source_worksheet,
  ADD COLUMN source_category_label VARCHAR(120) NULL AFTER source_row_number,
  ADD COLUMN review_status ENUM('approved', 'unmapped', 'flagged', 'archived') NOT NULL DEFAULT 'approved' AFTER is_active,
  ADD COLUMN review_notes TEXT NULL AFTER review_status;
