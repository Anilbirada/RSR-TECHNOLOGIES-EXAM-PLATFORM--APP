const path = require('path');
const crypto = require('crypto');
require(path.resolve(__dirname, '../../backend-express/node_modules/dotenv')).config({ path: path.resolve(__dirname, '../../backend-express/.env') });
const bcrypt = require(path.resolve(__dirname, '../../backend-express/node_modules/bcryptjs'));
const { mysqlPool, pgPool } = require('../../backend-express/src/config/db');
const { syncAttemptToPostgres } = require('../../backend-express/src/services/analyticsSyncService');

async function runSeed() {
  console.log('Seeding RSR TECH EXAM databases...');

  const passwordHash = await bcrypt.hash('Password@123', 12);

  // 1. Institutions
  await mysqlPool.query(
    `INSERT IGNORE INTO institutions (id, name, code, email, phone, address, subscription_plan, max_students) VALUES
     (1, 'RSR Institute of Technology', 'RSRIT', 'admin@rsrit.edu', '+91-9876543210', 'Bengaluru, Karnataka', 'enterprise', 5000),
     (2, 'Apex Coding Academy', 'APEX', 'contact@apexcoding.io', '+91-9876501234', 'Hyderabad, Telangana', 'professional', 1500)`
  );

  // 2. Departments
  await mysqlPool.query(
    `INSERT IGNORE INTO departments (id, institution_id, name, code) VALUES
     (1, 1, 'Computer Science & Engineering', 'CSE'),
     (2, 1, 'Information Technology', 'IT'),
     (3, 2, 'Full Stack Engineering', 'FSE')`
  );

  // 3. Batches
  await mysqlPool.query(
    `INSERT IGNORE INTO batches (id, institution_id, department_id, name, academic_year) VALUES
     (1, 1, 1, 'CSE-2026-A', '2026-2027'),
     (2, 1, 2, 'IT-2026-B', '2026-2027'),
     (3, 2, 3, 'FS-2026-Pro', '2026-2027')`
  );

  // 4. Users across all 4 roles
  await mysqlPool.query(
    `INSERT IGNORE INTO users (id, role_id, institution_id, department_id, batch_id, full_name, email, password_hash, registration_number) VALUES
     (1, 1, NULL, NULL, NULL, 'RSR Super Administrator', 'superadmin@rsrtech.com', ?, 'SA-001'),
     (2, 2, 1, 1, NULL, 'Dr. Kavita Nair', 'admin@rsrtech.com', ?, 'IA-101'),
     (3, 3, 1, 1, NULL, 'Prof. Vikram Rao', 'mentor@rsrtech.com', ?, 'MN-201'),
     (4, 4, 1, 1, 1, 'Ananya Sharma', 'student@rsrtech.com', ?, 'RSR26CSE001'),
     (5, 4, 1, 1, 1, 'Arjun Mehta', 'arjun@rsrtech.com', ?, 'RSR26CSE002'),
     (6, 4, 1, 2, 2, 'Priya Krishnan', 'priya@rsrtech.com', ?, 'RSR26IT003')`,
    [passwordHash, passwordHash, passwordHash, passwordHash, passwordHash, passwordHash]
  );

  await mysqlPool.query(
    `INSERT IGNORE INTO mentor_assignments (mentor_id, student_id, batch_id) VALUES (3, 4, 1), (3, 5, 1)`
  );

  // Helper to resolve topic ID
  const [topicRows] = await mysqlPool.query('SELECT id, category_id, name FROM topics');
  const findTopicId = (catId, namePart) => {
    const found = topicRows.find((t) => t.category_id === catId && t.name.toLowerCase().includes(namePart.toLowerCase()));
    return found ? found.id : topicRows.find((t) => t.category_id === catId).id;
  };

  // 5. Rich Question Bank across all 8 categories, 4 difficulties, 7 formats
  const [[existingQ]] = await mysqlPool.query('SELECT COUNT(*) AS cnt FROM questions');
  if (existingQ.cnt === 0) {
    const questions = [
      // HTML5 (1)
      {
        cat: 1, topic: 'Semantic elements', diff: 'Beginner', fmt: 'single_choice',
        title: 'Semantic Article vs Section',
        stmt: 'Which HTML5 semantic element represents a self-contained composition intended to be independently distributable or reusable?',
        code: null, marks: 2, neg: 0.5, tags: 'html5,semantic',
        exp: '<article> represents self-contained content such as a blog post, news story, or forum post.',
        opts: [
          ['<section>', false], ['<article>', true], ['<aside>', false], ['<div>', false],
        ],
      },
      {
        cat: 1, topic: 'Forms', diff: 'Intermediate', fmt: 'multiple_choice',
        title: 'HTML5 Native Form Validation Attributes',
        stmt: 'Select ALL attributes that enforce native HTML5 constraint validation on an <input> element.',
        code: '<input type="text" ... />', marks: 3, neg: 0.5, tags: 'html5,forms,validation',
        exp: 'required, pattern, and minlength/maxlength are native HTML5 validation attributes; placeholder is purely visual.',
        opts: [
          ['required', true], ['pattern', true], ['placeholder', false], ['minlength', true],
        ],
      },
      {
        cat: 1, topic: 'Accessibility', diff: 'Intermediate', fmt: 'error_identification',
        title: 'Accessible Image Markup',
        stmt: 'Identify the accessibility defect in the following HTML5 snippet:',
        code: '<button onclick="submitForm()">\n  <img src="/icons/save.svg">\n</button>', marks: 2, neg: 0.5, tags: 'html5,a11y',
        exp: 'Icon-only buttons require an accessible name via alt text on the image or aria-label on the button.',
        opts: [
          ['Missing alt attribute or aria-label for screen readers', true],
          ['<button> cannot wrap an <img> tag in HTML5', false],
          ['SVG files cannot be used in <img> tags', false],
          ['onclick is deprecated in HTML5', false],
        ],
      },
      {
        cat: 1, topic: 'HTML5 APIs', diff: 'Advanced', fmt: 'scenario',
        title: 'Offline Storage Selection',
        stmt: 'You are building an offline-capable code editor that must persist structured syntax trees (>50MB) asynchronously in the browser. Which HTML5 API is most appropriate?',
        code: null, marks: 3, neg: 0.5, tags: 'html5,storage',
        exp: 'IndexedDB provides asynchronous, indexed, large-capacity structured client-side storage.',
        opts: [
          ['localStorage', false], ['sessionStorage', false], ['IndexedDB', true], ['document.cookie', false],
        ],
      },

      // CSS3 (2)
      {
        cat: 2, topic: 'Flexbox', diff: 'Beginner', fmt: 'single_choice',
        title: 'Flexbox Main Axis Alignment',
        stmt: 'Which CSS3 property aligns flex items along the main axis?',
        code: '.container { display: flex; }', marks: 2, neg: 0.5, tags: 'css3,flexbox',
        exp: 'justify-content controls alignment along the main axis, while align-items controls the cross axis.',
        opts: [
          ['align-items', false], ['justify-content', true], ['flex-wrap', false], ['place-self', false],
        ],
      },
      {
        cat: 2, topic: 'Grid', diff: 'Intermediate', fmt: 'code_output',
        title: 'CSS Grid Explicit Tracks',
        stmt: 'How many equal-width columns are created by the following CSS Grid rule?',
        code: '.grid {\n  display: grid;\n  grid-template-columns: repeat(3, minmax(0, 1fr));\n  gap: 1rem;\n}', marks: 2, neg: 0.5, tags: 'css3,grid',
        exp: 'repeat(3, minmax(0, 1fr)) creates 3 equal fractional columns that can shrink to 0 if needed.',
        opts: [
          ['2 columns', false], ['3 equal columns', true], ['4 columns', false], ['Auto-fit responsive columns', false],
        ],
      },
      {
        cat: 2, topic: 'Box model', diff: 'Intermediate', fmt: 'fill_concept',
        title: 'Border-Box Sizing',
        stmt: 'Setting box-sizing: ________ ensures that padding and border are included within the element’s declared width and height.',
        code: '* { box-sizing: ________; }', marks: 2, neg: 0.5, tags: 'css3,box-model',
        exp: 'border-box includes content, padding, and border inside the specified width and height.',
        opts: [
          ['content-box', false], ['border-box', true], ['padding-box', false], ['inherit-box', false],
        ],
      },
      {
        cat: 2, topic: 'Selectors', diff: 'Advanced', fmt: 'single_choice',
        title: 'CSS Specificity Calculation',
        stmt: 'Which selector has the highest CSS specificity?',
        code: null, marks: 3, neg: 1, tags: 'css3,specificity',
        exp: 'An ID selector (#app) has specificity (1,0,0), which outweighs any combination of class/attribute/pseudo-class selectors.',
        opts: [
          ['div.card > ul li.active', false], ['#app .nav', true], ['section article p::first-line', false], ['[data-theme="dark"].panel', false],
        ],
      },

      // JavaScript (3)
      {
        cat: 3, topic: 'Promises', diff: 'Intermediate', fmt: 'code_output',
        title: 'Microtask vs Macrotask Event Loop',
        stmt: 'What is the exact console output order of the following JavaScript code?',
        code: 'console.log("A");\nsetTimeout(() => console.log("B"), 0);\nPromise.resolve().then(() => console.log("C"));\nconsole.log("D");', marks: 3, neg: 1, tags: 'js,event-loop,promises',
        exp: 'Synchronous logs (A, D) run first, then microtasks (Promise.then -> C), then macrotasks (setTimeout -> B).',
        opts: [
          ['A, B, C, D', false], ['A, D, C, B', true], ['A, C, D, B', false], ['A, D, B, C', false],
        ],
      },
      {
        cat: 3, topic: 'ES6+', diff: 'Beginner', fmt: 'single_choice',
        title: 'Const Object Immutability',
        stmt: 'What happens when you modify a property of an object declared with const in JavaScript?',
        code: 'const user = { name: "RSR" };\nuser.name = "Tech";', marks: 2, neg: 0.5, tags: 'js,es6',
        exp: 'const prevents reassignment of the variable binding, not mutation of the object properties.',
        opts: [
          ['Throws TypeError at runtime', false], ['Updates user.name to "Tech" successfully', true], ['Silently ignores the change in strict mode', false], ['Creates a new copy of user', false],
        ],
      },
      {
        cat: 3, topic: 'Async/Await', diff: 'Advanced', fmt: 'error_identification',
        title: 'Parallel Async/Await Bottleneck',
        stmt: 'Identify the performance bug in this async function:',
        code: 'async function loadDashboard() {\n  const users = await fetchUsers();\n  const exams = await fetchExams();\n  return { users, exams };\n}', marks: 3, neg: 0.5, tags: 'js,async',
        exp: 'Sequential awaits create a request waterfall; independent promises should run concurrently with Promise.all([fetchUsers(), fetchExams()]).',
        opts: [
          ['Sequential await causes unnecessary waterfall; use Promise.all', true],
          ['async functions cannot return objects', false],
          ['await cannot be used twice in one function', false],
          ['Missing new Promise wrapper', false],
        ],
      },
      {
        cat: 3, topic: 'Arrays', diff: 'Intermediate', fmt: 'code_output',
        title: 'Array Reduce Aggregation',
        stmt: 'What value does total evaluate to?',
        code: 'const nums = [10, 20, 30];\nconst total = nums.reduce((acc, n) => acc + n, 5);', marks: 2, neg: 0.5, tags: 'js,arrays',
        exp: 'Starting from initialValue 5, 5 + 10 + 20 + 30 = 65.',
        opts: [
          ['60', false], ['65', true], ['35', false], ['NaN', false],
        ],
      },

      // PHP (4)
      {
        cat: 4, topic: 'Database connectivity', diff: 'Intermediate', fmt: 'single_choice',
        title: 'SQL Injection Prevention in PHP PDO',
        stmt: 'Which PHP PDO approach safely prevents SQL injection for user-supplied parameters?',
        code: null, marks: 2, neg: 0.5, tags: 'php,pdo,security',
        exp: 'Prepared statements with bound parameters separate SQL structure from user data.',
        opts: [
          ['String interpolation inside $pdo->query()', false], ['Prepared statements via $pdo->prepare() and execute([...])', true], ['Using addslashes() on every input', false], ['Base64-encoding the SQL query', false],
        ],
      },
      {
        cat: 4, topic: 'OOP', diff: 'Advanced', fmt: 'code_output',
        title: 'PHP 8 Constructor Property Promotion',
        stmt: 'What does the following PHP 8 code output?',
        code: 'class Exam {\n  public function __construct(public string $title, private int $marks = 100) {}\n  public function info(): string { return "$this->title:$this->marks"; }\n}\necho (new Exam("PHP"))->info();', marks: 3, neg: 0.5, tags: 'php,oop',
        exp: 'Constructor property promotion defines and initializes $title and $marks automatically.',
        opts: [
          ['PHP:100', true], ['Fatal error: undefined property', false], ['PHP:0', false], ['Exam:100', false],
        ],
      },
      {
        cat: 4, topic: 'Security', diff: 'Intermediate', fmt: 'multiple_choice',
        title: 'PHP Password Hashing Best Practices',
        stmt: 'Select ALL valid PHP functions for secure password hashing and verification.',
        code: null, marks: 3, neg: 0.5, tags: 'php,security',
        exp: 'password_hash() with PASSWORD_DEFAULT/ARGON2ID and password_verify() are the standard secure functions; md5/sha1 are insecure.',
        opts: [
          ['password_hash()', true], ['password_verify()', true], ['md5()', false], ['sha1()', false],
        ],
      },
      {
        cat: 4, topic: 'Sessions', diff: 'Beginner', fmt: 'fill_concept',
        title: 'Starting a PHP Session',
        stmt: 'Before reading or writing $_SESSION variables in PHP, you must invoke ________.',
        code: null, marks: 2, neg: 0.5, tags: 'php,sessions',
        exp: 'session_start() initializes or resumes the session state.',
        opts: [
          ['session_init()', false], ['session_start()', true], ['session_open()', false], ['start_session()', false],
        ],
      },

      // React.js (5)
      {
        cat: 5, topic: 'Hooks', diff: 'Intermediate', fmt: 'single_choice',
        title: 'useEffect Dependency Array',
        stmt: 'When does a useEffect hook with an empty dependency array [] execute?',
        code: 'useEffect(() => {\n  fetchExam();\n}, []);', marks: 2, neg: 0.5, tags: 'react,hooks',
        exp: 'An empty dependency array runs the effect once after initial mount (and its cleanup on unmount).',
        opts: [
          ['On every render', false], ['Only once after initial mount', true], ['Never', false], ['Only when props change', false],
        ],
      },
      {
        cat: 5, topic: 'State', diff: 'Intermediate', fmt: 'error_identification',
        title: 'React State Mutation Bug',
        stmt: 'Why does the UI fail to re-render in this React component?',
        code: 'const [items, setItems] = useState([1, 2]);\nfunction addItem() {\n  items.push(3);\n  setItems(items);\n}', marks: 3, neg: 0.5, tags: 'react,state',
        exp: 'Mutating the array in place keeps the same object reference, so React’s Object.is comparison skips re-rendering.',
        opts: [
          ['items.push mutates state in place; pass a new array [...items, 3]', true],
          ['useState cannot store arrays', false],
          ['setItems must be called inside useEffect', false],
          ['push() returns undefined', false],
        ],
      },
      {
        cat: 5, topic: 'Context API', diff: 'Advanced', fmt: 'scenario',
        title: 'Avoiding Prop Drilling',
        stmt: 'Authentication state and role permissions must be accessed by deeply nested dashboard widgets without passing props through 6 intermediate components. Which React pattern solves this natively?',
        code: null, marks: 2, neg: 0.5, tags: 'react,context',
        exp: 'React Context API (createContext + useContext) shares global/auth state without prop drilling.',
        opts: [
          ['Context API with useContext', true], ['HTML5 localStorage polling', false], ['Multiple useRef hooks', false], ['CSS custom properties', false],
        ],
      },
      {
        cat: 5, topic: 'JSX', diff: 'Beginner', fmt: 'single_choice',
        title: 'List Rendering Keys',
        stmt: 'Why does React require a unique key prop when rendering lists of elements?',
        code: '{questions.map(q => <QuestionCard key={q.id} data={q} />)}', marks: 2, neg: 0.5, tags: 'react,jsx',
        exp: 'Keys help React reconciliation identify which items changed, were added, or were removed.',
        opts: [
          ['To style list items automatically', false], ['To enable efficient Virtual DOM reconciliation', true], ['To sort the array in place', false], ['To pass the index to CSS', false],
        ],
      },

      // Express.js (6)
      {
        cat: 6, topic: 'Middleware', diff: 'Intermediate', fmt: 'code_output',
        title: 'Express Middleware Execution Flow',
        stmt: 'What happens if an Express middleware neither sends a response nor calls next()?',
        code: 'app.use((req, res, next) => {\n  console.log(req.method, req.url);\n});', marks: 2, neg: 0.5, tags: 'express,middleware',
        exp: 'Without res.send/json or next(), the request hangs indefinitely until the client times out.',
        opts: [
          ['Express automatically forwards to the next route', false], ['The HTTP request hangs and eventually times out', true], ['Express returns HTTP 204', false], ['Node.js throws an uncaught exception immediately', false],
        ],
      },
      {
        cat: 6, topic: 'Authentication', diff: 'Advanced', fmt: 'multiple_choice',
        title: 'Express JWT & RBAC Security',
        stmt: 'Select ALL essential security controls for an Express.js REST API handling online examinations.',
        code: null, marks: 3, neg: 0.5, tags: 'express,security,rbac',
        exp: 'JWT verification, RBAC middleware, rate limiting, and Helmet headers are core Express security controls.',
        opts: [
          ['Verify JWT signature on protected routes', true],
          ['Enforce role-based authorization middleware', true],
          ['Trust exam scores calculated in browser localStorage', false],
          ['Apply rate limiting on login endpoints', true],
        ],
      },
      {
        cat: 6, topic: 'Error handling', diff: 'Intermediate', fmt: 'fill_concept',
        title: 'Express Error Middleware Signature',
        stmt: 'An Express error-handling middleware function must declare ________ parameters: (err, req, res, next).',
        code: null, marks: 2, neg: 0.5, tags: 'express,errors',
        exp: 'Express identifies error-handling middleware by its 4-argument arity (err, req, res, next).',
        opts: [
          ['2', false], ['3', false], ['4', true], ['5', false],
        ],
      },
      {
        cat: 6, topic: 'HTTP methods', diff: 'Beginner', fmt: 'single_choice',
        title: 'Idempotent Resource Replacement',
        stmt: 'Which HTTP method is semantically designed to be idempotent for replacing/updating an existing resource?',
        code: null, marks: 2, neg: 0.5, tags: 'express,rest',
        exp: 'PUT is idempotent for updating/replacing a known resource, whereas POST creates new resources.',
        opts: [
          ['POST', false], ['PUT', true], ['CONNECT', false], ['TRACE', false],
        ],
      },

      // MySQL (7)
      {
        cat: 7, topic: 'Joins', diff: 'Intermediate', fmt: 'sql_query',
        title: 'LEFT JOIN Unmatched Rows',
        stmt: 'Which query returns ALL students, including those who have never attempted any examination?',
        code: '-- Tables: users(id, full_name), exam_attempts(id, student_id)', marks: 3, neg: 0.5, tags: 'mysql,joins',
        exp: 'LEFT JOIN preserves all rows from the left table (users) even when no matching row exists in exam_attempts.',
        opts: [
          ['SELECT u.full_name, ea.id FROM users u INNER JOIN exam_attempts ea ON ea.student_id = u.id;', false],
          ['SELECT u.full_name, ea.id FROM users u LEFT JOIN exam_attempts ea ON ea.student_id = u.id;', true],
          ['SELECT u.full_name, ea.id FROM users u RIGHT JOIN exam_attempts ea ON ea.student_id = u.id;', false],
          ['SELECT u.full_name, ea.id FROM users u CROSS JOIN exam_attempts ea;', false],
        ],
      },
      {
        cat: 7, topic: 'Transactions', diff: 'Advanced', fmt: 'scenario',
        title: 'Preventing Duplicate Exam Submissions',
        stmt: 'Two simultaneous submit requests arrive for the same exam_attempts row. Which MySQL locking mechanism inside a transaction prevents double evaluation?',
        code: null, marks: 3, neg: 1, tags: 'mysql,transactions,locking',
        exp: 'SELECT ... FOR UPDATE acquires an exclusive row lock inside an InnoDB transaction until COMMIT/ROLLBACK.',
        opts: [
          ['SELECT * FROM exam_attempts WHERE id = ? FOR UPDATE', true],
          ['SELECT * FROM exam_attempts WHERE id = ? LIMIT 1', false],
          ['USE MEMORY ENGINE', false],
          ['SET AUTOCOMMIT = 1', false],
        ],
      },
      {
        cat: 7, topic: 'Indexes', diff: 'Intermediate', fmt: 'single_choice',
        title: 'B-Tree Composite Index Order',
        stmt: 'Given INDEX idx_cat_diff (category_id, difficulty), which WHERE clause can use the leftmost prefix of the index effectively?',
        code: null, marks: 2, neg: 0.5, tags: 'mysql,indexes',
        exp: 'MySQL B-Tree composite indexes follow the leftmost prefix rule (category_id first).',
        opts: [
          ['WHERE difficulty = "Advanced"', false],
          ['WHERE category_id = 3 AND difficulty = "Advanced"', true],
          ['WHERE LOWER(difficulty) = "advanced"', false],
          ['WHERE marks > 2', false],
        ],
      },
      {
        cat: 7, topic: 'Aggregate functions', diff: 'Beginner', fmt: 'sql_query',
        title: 'Filtering Grouped Results',
        stmt: 'Which SQL clause filters groups created by GROUP BY based on an aggregate condition like AVG(percentage) >= 75?',
        code: null, marks: 2, neg: 0.5, tags: 'mysql,sql',
        exp: 'HAVING filters aggregated groups after GROUP BY; WHERE filters individual rows before grouping.',
        opts: [
          ['WHERE', false], ['HAVING', true], ['ORDER BY', false], ['DISTINCT', false],
        ],
      },

      // PostgreSQL (8)
      {
        cat: 8, topic: 'JSON and JSONB', diff: 'Intermediate', fmt: 'sql_query',
        title: 'JSON vs JSONB in PostgreSQL',
        stmt: 'Why is JSONB preferred over JSON for analytics and indexed lookups in PostgreSQL?',
        code: null, marks: 3, neg: 0.5, tags: 'postgresql,jsonb',
        exp: 'JSONB stores decomposed binary JSON, supports GIN indexing, and avoids re-parsing on every query.',
        opts: [
          ['JSONB stores decomposed binary data and supports GIN indexes', true],
          ['JSONB preserves whitespace and duplicate keys', false],
          ['JSON cannot store nested objects', false],
          ['JSONB is only available for temporary tables', false],
        ],
      },
      {
        cat: 8, topic: 'Triggers', diff: 'Advanced', fmt: 'single_choice',
        title: 'PostgreSQL Trigger Function Return Type',
        stmt: 'What return type must a PostgreSQL PL/pgSQL trigger function declare?',
        code: 'CREATE FUNCTION audit_fn() RETURNS ________ AS $$ ... $$ LANGUAGE plpgsql;', marks: 3, neg: 0.5, tags: 'postgresql,triggers',
        exp: 'Trigger functions in PostgreSQL must be declared with RETURNS trigger.',
        opts: [
          ['VOID', false], ['TRIGGER', true], ['RECORD', false], ['BOOLEAN', false],
        ],
      },
      {
        cat: 8, topic: 'Database architecture', diff: 'Expert', fmt: 'single_choice',
        title: 'PostgreSQL MVCC',
        stmt: 'How does PostgreSQL’s MVCC (Multi-Version Concurrency Control) ensure readers do not block writers?',
        code: null, marks: 4, neg: 1, tags: 'postgresql,mvcc',
        exp: 'MVCC keeps multiple row versions (tuple snapshots) so readers see a consistent snapshot without acquiring read locks that block writers.',
        opts: [
          ['By locking the entire table during SELECT queries', false],
          ['By maintaining tuple versions and transaction snapshots', true],
          ['By disabling transactions during concurrent reads', false],
          ['By storing all tables in memory', false],
        ],
      },
      {
        cat: 8, topic: 'Views', diff: 'Intermediate', fmt: 'sql_query',
        title: 'Materialized Views in PostgreSQL',
        stmt: 'Which command updates the stored data of a PostgreSQL MATERIALIZED VIEW?',
        code: null, marks: 2, neg: 0.5, tags: 'postgresql,views',
        exp: 'Materialized views cache query results on disk and are updated with REFRESH MATERIALIZED VIEW.',
        opts: [
          ['UPDATE MATERIALIZED VIEW view_name;', false],
          ['REFRESH MATERIALIZED VIEW view_name;', true],
          ['REBUILD VIEW view_name;', false],
          ['SYNC VIEW view_name;', false],
        ],
      },
    ];

    for (const q of questions) {
      const topicId = findTopicId(q.cat, q.topic);
      const [res] = await mysqlPool.query(
        `INSERT INTO questions (
          category_id, topic_id, institution_id, created_by, difficulty, question_format,
          title, statement, code_snippet, explanation, marks, negative_marks, tags
        ) VALUES (?, ?, 1, 3, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [q.cat, topicId, q.diff, q.fmt, q.title, q.stmt, q.code, q.exp, q.marks, q.neg, q.tags]
      );
      const labels = ['A', 'B', 'C', 'D'];
      for (let i = 0; i < q.opts.length; i += 1) {
        await mysqlPool.query(
          `INSERT INTO question_options (question_id, option_label, option_text, is_correct, sort_order)
           VALUES (?, ?, ?, ?, ?)`,
          [res.insertId, labels[i], q.opts[i][0], q.opts[i][1] ? 1 : 0, i + 1]
        );
      }
    }
    console.log(`Inserted ${questions.length} programming questions across 8 categories.`);
  }

  // 6. Seed Examinations if none exist
  const [[existingExams]] = await mysqlPool.query('SELECT COUNT(*) AS cnt FROM examinations');
  if (existingExams.cnt === 0) {
    const createSeedExam = async ({ catId, tplId, title, desc, duration, neg, isPractice }) => {
      const [qRows] = await mysqlPool.query(
        'SELECT id, marks FROM questions WHERE category_id = ? AND is_active = 1',
        [catId]
      );
      const totalMarks = qRows.reduce((s, r) => s + Number(r.marks), 0);
      const passingMarks = Number((totalMarks * 0.6).toFixed(2));
      const [ins] = await mysqlPool.query(
        `INSERT INTO examinations (
          institution_id, created_by, category_id, template_id, title, description, instructions,
          difficulty_filter, total_questions, duration_minutes, total_marks, passing_marks,
          negative_marking_enabled, randomize_questions, randomize_options, attempt_limit,
          instant_result, show_explanations, certificate_enabled, certificate_min_percentage,
          is_practice, status
        ) VALUES (1, 3, ?, ?, ?, ?, ?, 'All', ?, ?, ?, ?, ?, 1, 1, 3, 1, 1, 1, 60.00, ?, 'active')`,
        [
          catId,
          tplId,
          title,
          desc,
          'Read each programming question carefully. Answers auto-save automatically. Timer is enforced by the server.',
          qRows.length,
          duration,
          totalMarks,
          passingMarks,
          neg ? 1 : 0,
          isPractice ? 1 : 0,
        ]
      );
      for (let i = 0; i < qRows.length; i += 1) {
        await mysqlPool.query(
          'INSERT INTO examination_questions (examination_id, question_id, sort_order) VALUES (?, ?, ?)',
          [ins.insertId, qRows[i].id, i + 1]
        );
      }
      await mysqlPool.query(
        'INSERT INTO examination_assignments (examination_id, batch_id, assigned_by) VALUES (?, 1, 3)',
        [ins.insertId]
      );
      return ins.insertId;
    };

    const jsExamId = await createSeedExam({
      catId: 3, tplId: 3, title: 'JavaScript ES6+ & Async Mastery Exam',
      desc: 'Evaluates event loop, promises, async/await, and array transformations.', duration: 25, neg: true, isPractice: false,
    });
    const reactExamId = await createSeedExam({
      catId: 5, tplId: 5, title: 'React.js Hooks & Architecture Assessment',
      desc: 'Covers hooks, immutable state, Context API, and JSX reconciliation.', duration: 25, neg: false, isPractice: false,
    });
    await createSeedExam({
      catId: 7, tplId: 7, title: 'MySQL Transactions & Indexing Evaluation',
      desc: 'Tests SQL joins, InnoDB row locking, indexes, and aggregations.', duration: 30, neg: false, isPractice: false,
    });
    await createSeedExam({
      catId: 1, tplId: 1, title: 'HTML5 Semantic & Accessibility Practice',
      desc: 'Open practice test covering semantic tags, native form validation, and ARIA.', duration: 20, neg: false, isPractice: true,
    });

    // Seed 2 completed attempts so PostgreSQL analytics & certificates are populated immediately
    const seedCompletedAttempt = async (examId, studentId, allCorrect) => {
      const [eq] = await mysqlPool.query(
        'SELECT q.id, q.marks FROM examination_questions eq JOIN questions q ON q.id = eq.question_id WHERE eq.examination_id = ?',
        [examId]
      );
      const qIds = eq.map((r) => r.id);
      const totalMarks = eq.reduce((s, r) => s + Number(r.marks), 0);
      let obtained = 0;
      let correctCount = 0;

      const [att] = await mysqlPool.query(
        `INSERT INTO exam_attempts (
          examination_id, student_id, attempt_number, status, question_order_json,
          started_at, expires_at, submitted_at, time_consumed_seconds,
          total_questions, attempted_count, correct_count, incorrect_count,
          obtained_marks, total_marks, percentage, passed
        ) VALUES (?, ?, 1, 'submitted', ?, DATE_SUB(NOW(), INTERVAL 20 MINUTE), DATE_ADD(NOW(), INTERVAL 10 MINUTE), NOW(), 420, ?, ?, 0, 0, 0, ?, 0, 0)`,
        [examId, studentId, JSON.stringify(qIds), qIds.length, qIds.length, totalMarks]
      );

      for (let i = 0; i < qIds.length; i += 1) {
        const qId = qIds[i];
        const [opts] = await mysqlPool.query('SELECT id, is_correct FROM question_options WHERE question_id = ?', [qId]);
        const pickCorrect = allCorrect || i < qIds.length - 1;
        const chosen = opts.filter((o) => (pickCorrect ? o.is_correct : !o.is_correct)).slice(0, 1).map((o) => o.id);
        const marks = pickCorrect ? Number(eq[i].marks) : 0;
        if (pickCorrect) {
          obtained += marks;
          correctCount += 1;
        }
        await mysqlPool.query(
          `INSERT INTO exam_answers (attempt_id, question_id, selected_option_ids_json, is_marked_review, is_visited, is_correct, marks_awarded)
           VALUES (?, ?, ?, 0, 1, ?, ?)`,
          [att.insertId, qId, JSON.stringify(chosen), pickCorrect ? 1 : 0, marks]
        );
      }

      const pct = Number(((obtained / totalMarks) * 100).toFixed(2));
      const passed = pct >= 60 ? 1 : 0;
      await mysqlPool.query(
        `UPDATE exam_attempts SET correct_count = ?, incorrect_count = ?, obtained_marks = ?, percentage = ?, passed = ? WHERE id = ?`,
        [correctCount, qIds.length - correctCount, obtained, pct, passed, att.insertId]
      );

      if (passed) {
        const [exRow] = await mysqlPool.query('SELECT institution_id, category_id FROM examinations WHERE id = ?', [examId]);
        await mysqlPool.query(
          `INSERT IGNORE INTO certificates (
            attempt_id, student_id, examination_id, institution_id, category_id,
            certificate_number, verification_id, obtained_marks, total_marks, percentage
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            att.insertId, studentId, examId, exRow[0].institution_id, exRow[0].category_id,
            `RSR-2026-${String(att.insertId).padStart(6, '0')}`,
            crypto.randomBytes(6).toString('hex').toUpperCase(),
            obtained, totalMarks, pct,
          ]
        );
      }

      await syncAttemptToPostgres(att.insertId);
    };

    await seedCompletedAttempt(jsExamId, 5, true);
    await seedCompletedAttempt(reactExamId, 4, false);
    console.log('Seeded examinations, sample attempts, certificates, and PostgreSQL analytics.');
  }

  console.log('Seed completed successfully!');
  await mysqlPool.end();
  await pgPool.end();
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
