USE rsr_tech_exam;

INSERT IGNORE INTO roles (id, name, description) VALUES
(1, 'super_admin', 'Complete platform control across all institutions, users, settings, and analytics'),
(2, 'institution_admin', 'Manage institution profile, departments, batches, students, mentors, and exams'),
(3, 'mentor', 'Create programming exams, manage questions, monitor students, and review performance'),
(4, 'student', 'Attempt assigned programming examinations, view results, analytics, and certificates');

INSERT IGNORE INTO programming_categories (id, name, slug, description, icon) VALUES
(1, 'HTML5', 'html5', 'Semantic markup, forms, accessibility, multimedia, and HTML5 web APIs', 'code'),
(2, 'CSS3', 'css3', 'Selectors, box model, Flexbox, Grid, responsive design, and animations', 'palette'),
(3, 'JavaScript', 'javascript', 'ES6+, DOM, events, closures, promises, async/await, and error handling', 'terminal'),
(4, 'PHP', 'php', 'Server-side PHP syntax, OOP, sessions, PDO database connectivity, and security', 'server'),
(5, 'React.js', 'reactjs', 'Components, JSX, props, state, hooks, Context API, routing, and lifecycle', 'cpu'),
(6, 'Express.js', 'expressjs', 'Routing, middleware, REST APIs, authentication, authorization, and security', 'layers'),
(7, 'MySQL', 'mysql', 'Relational fundamentals, SQL queries, joins, indexes, constraints, and transactions', 'database'),
(8, 'PostgreSQL', 'postgresql', 'Architecture, advanced SQL, views, triggers, JSONB, and administration', 'hard-drive');

-- HTML5 Topics
INSERT IGNORE INTO topics (category_id, name, slug) VALUES
(1, 'Semantic elements', 'semantic-elements'),
(1, 'Forms', 'forms'),
(1, 'Tables', 'tables'),
(1, 'Multimedia', 'multimedia'),
(1, 'HTML attributes', 'html-attributes'),
(1, 'Accessibility', 'accessibility'),
(1, 'HTML5 APIs', 'html5-apis');

-- CSS3 Topics
INSERT IGNORE INTO topics (category_id, name, slug) VALUES
(2, 'Selectors', 'selectors'),
(2, 'Box model', 'box-model'),
(2, 'Flexbox', 'flexbox'),
(2, 'Grid', 'grid'),
(2, 'Positioning', 'positioning'),
(2, 'Responsive design', 'responsive-design'),
(2, 'Animations', 'animations'),
(2, 'Transitions', 'transitions');

-- JavaScript Topics
INSERT IGNORE INTO topics (category_id, name, slug) VALUES
(3, 'Variables', 'variables'),
(3, 'Data types', 'data-types'),
(3, 'Operators', 'operators'),
(3, 'Functions', 'functions'),
(3, 'Arrays', 'arrays'),
(3, 'Objects', 'objects'),
(3, 'DOM', 'dom'),
(3, 'Events', 'events'),
(3, 'Promises', 'promises'),
(3, 'Async/Await', 'async-await'),
(3, 'ES6+', 'es6-plus'),
(3, 'Error handling', 'error-handling');

-- PHP Topics
INSERT IGNORE INTO topics (category_id, name, slug) VALUES
(4, 'Syntax', 'syntax'),
(4, 'Variables', 'variables'),
(4, 'Data types', 'data-types'),
(4, 'Functions', 'functions'),
(4, 'Arrays', 'arrays'),
(4, 'OOP', 'oop'),
(4, 'Sessions', 'sessions'),
(4, 'Cookies', 'cookies'),
(4, 'Form handling', 'form-handling'),
(4, 'Database connectivity', 'database-connectivity'),
(4, 'Security', 'security');

-- React.js Topics
INSERT IGNORE INTO topics (category_id, name, slug) VALUES
(5, 'Components', 'components'),
(5, 'JSX', 'jsx'),
(5, 'Props', 'props'),
(5, 'State', 'state'),
(5, 'Hooks', 'hooks'),
(5, 'useEffect', 'useeffect'),
(5, 'useState', 'usestate'),
(5, 'Context API', 'context-api'),
(5, 'Routing', 'routing'),
(5, 'Forms', 'forms'),
(5, 'Component lifecycle', 'component-lifecycle'),
(5, 'API integration', 'api-integration');

-- Express.js Topics
INSERT IGNORE INTO topics (category_id, name, slug) VALUES
(6, 'Routing', 'routing'),
(6, 'Middleware', 'middleware'),
(6, 'REST APIs', 'rest-apis'),
(6, 'Request and response', 'request-and-response'),
(6, 'Error handling', 'error-handling'),
(6, 'Authentication', 'authentication'),
(6, 'Authorization', 'authorization'),
(6, 'HTTP methods', 'http-methods'),
(6, 'API security', 'api-security');

-- MySQL Topics
INSERT IGNORE INTO topics (category_id, name, slug) VALUES
(7, 'Database fundamentals', 'database-fundamentals'),
(7, 'SQL queries', 'sql-queries'),
(7, 'SELECT', 'select'),
(7, 'INSERT', 'insert'),
(7, 'UPDATE', 'update'),
(7, 'DELETE', 'delete'),
(7, 'Joins', 'joins'),
(7, 'Constraints', 'constraints'),
(7, 'Indexes', 'indexes'),
(7, 'Relationships', 'relationships'),
(7, 'Transactions', 'transactions'),
(7, 'Aggregate functions', 'aggregate-functions');

-- PostgreSQL Topics
INSERT IGNORE INTO topics (category_id, name, slug) VALUES
(8, 'Database architecture', 'database-architecture'),
(8, 'SQL queries', 'sql-queries'),
(8, 'Joins', 'joins'),
(8, 'Constraints', 'constraints'),
(8, 'Indexes', 'indexes'),
(8, 'Views', 'views'),
(8, 'Functions', 'functions'),
(8, 'Triggers', 'triggers'),
(8, 'Transactions', 'transactions'),
(8, 'JSON and JSONB', 'json-and-jsonb'),
(8, 'PostgreSQL administration', 'postgresql-administration');

-- Examination Templates
INSERT IGNORE INTO examination_templates (name, category_id, description, default_duration_minutes, default_total_questions, default_passing_percentage, config_json) VALUES
('HTML5 Assessment', 1, 'Standardized HTML5 semantic markup, forms, accessibility, and APIs assessment.', 30, 15, 60.00, '{"negative_marking": false, "randomize_questions": true}'),
('CSS3 Assessment', 2, 'Comprehensive CSS3 Flexbox, Grid, positioning, responsive design, and animations exam.', 30, 15, 60.00, '{"negative_marking": false, "randomize_questions": true}'),
('JavaScript Assessment', 3, 'Core and modern ES6+ JavaScript, async/await, closures, DOM, and error handling.', 45, 20, 60.00, '{"negative_marking": true, "randomize_questions": true}'),
('PHP Assessment', 4, 'Server-side PHP 8+, OOP, sessions, PDO database connectivity, and security.', 40, 20, 60.00, '{"negative_marking": false, "randomize_questions": true}'),
('React.js Assessment', 5, 'Component architecture, hooks, state management, routing, and API integration.', 45, 20, 65.00, '{"negative_marking": false, "randomize_questions": true}'),
('Express.js Assessment', 6, 'REST API design, middleware pipelines, JWT auth, RBAC, and API security.', 40, 20, 65.00, '{"negative_marking": true, "randomize_questions": true}'),
('MySQL Assessment', 7, 'Relational modeling, complex joins, indexes, transactions, and query optimization.', 40, 20, 60.00, '{"negative_marking": false, "randomize_questions": true}'),
('PostgreSQL Assessment', 8, 'Advanced PostgreSQL architecture, JSONB, triggers, views, and administration.', 45, 20, 65.00, '{"negative_marking": true, "randomize_questions": true}'),
('Full Stack Web Development Assessment', 3, 'Cross-technology full-stack engineering evaluation covering frontend, backend, and databases.', 60, 30, 65.00, '{"negative_marking": true, "randomize_questions": true}');

INSERT IGNORE INTO platform_settings (setting_key, setting_value) VALUES
('platform_name', 'RSR TECH EXAM'),
('default_certificate_min_percentage', '60'),
('allow_student_self_registration', 'true'),
('max_exam_duration_minutes', '180'),
('maintenance_mode', 'false');
