USE rsr_tech_exam;

-- Add Cloud Deployment (id=9) and GitHub (id=10) to programming_categories
INSERT IGNORE INTO programming_categories (id, name, slug, description, icon) VALUES
(9, 'Cloud Deployment', 'cloud-deployment', 'Cloud hosting, DNS, HTTPS/SSL, environment variables, production builds, and CI/CD', 'cloud'),
(10, 'GitHub', 'github', 'Git fundamentals, commits, branches, cloning, pull requests, merge conflicts, and workflows', 'git-branch');

INSERT IGNORE INTO topics (category_id, name, slug) VALUES
(9, 'Cloud Hosting & Architecture', 'cloud-hosting-architecture'),
(9, 'HTTPS, DNS & Environment Config', 'https-dns-env'),
(9, 'CI/CD & Production Reliability', 'cicd-reliability'),
(10, 'Git Fundamentals & Branching', 'git-fundamentals-branching'),
(10, 'Pull Requests & Merge Conflicts', 'pull-requests-conflicts'),
(10, 'GitHub Collaboration & Security', 'github-collaboration-security');

-- Add snapshot_hash on examinations and single-attempt DB lock + expired status on exam_attempts
ALTER TABLE examinations
  ADD COLUMN snapshot_hash VARCHAR(64) NULL AFTER published_snapshot_json;

ALTER TABLE exam_attempts
  MODIFY COLUMN status ENUM('in_progress', 'submitted', 'auto_submitted', 'expired') NOT NULL DEFAULT 'in_progress',
  ADD COLUMN single_attempt_lock TINYINT(1) NULL AFTER attempt_number,
  ADD UNIQUE KEY uq_single_attempt_lock (examination_id, student_id, single_attempt_lock);

-- Track provenance of questions (excel_import vs gap_filling)
ALTER TABLE questions
  ADD COLUMN question_source ENUM('seed', 'excel_import', 'gap_filling', 'manual') NOT NULL DEFAULT 'manual' AFTER tags;
