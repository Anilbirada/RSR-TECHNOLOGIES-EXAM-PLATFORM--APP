const path = require('path');
const XLSX = require(path.resolve(__dirname, '../../backend-express/node_modules/xlsx'));
require(path.resolve(__dirname, '../../backend-express/node_modules/dotenv')).config({
  path: path.resolve(__dirname, '../../backend-express/.env'),
});
const { mysqlPool } = require('../../backend-express/src/config/db');
const { analyzeSheetsObject, commitAnalyzedBatch } = require('../../backend-express/src/services/excelImportService');

const WORKBOOK_SHEETS = [
  {
    name: 'Test Instructions',
    rows: [
      ['Test Details', 'Value'],
      ['Total questions', '100'],
      ['Options per question', '4'],
      ['Suggested duration', '60 minutes (suggested)'],
      ['Suggested marks', '1 mark each; 100 marks total'],
      ['Question level', 'Basic / beginner-friendly'],
      ['Coverage', 'HTML, CSS, JavaScript, PHP, React, Express.js, MySQL, PostgreSQL, Web Basics, Cloud, GitHub'],
    ],
  },
  {
    name: 'Question Bank',
    rows: [
      ['Question No.', 'Technology / Topic', 'Question', 'Option A', 'Option B', 'Option C', 'Option D', 'Correct Option', 'Correct Answer'],
      ['1', 'HTML', 'What does HTML stand for?', 'HyperText Markup Language', 'HighText Machine Language', 'Hyper Tool Multi Language', 'Home Tool Markup Language', 'A', 'HyperText Markup Language'],
      ['2', 'HTML', 'Which tag is used for the largest heading?', '<h6>', '<head>', '<h1>', '<heading>', 'C', '<h1>'],
      ['3', 'HTML', 'Which tag creates a paragraph?', '<p>', '<para>', '<text>', '<pg>', 'A', '<p>'],
      ['4', 'HTML', 'Which attribute specifies the destination of a link?', 'src', 'href', 'link', 'target', 'B', 'href'],
      ['5', 'HTML', 'Which tag is used to display an image?', '<picture>', '<img>', '<image>', '<src>', 'B', '<img>'],
      ['6', 'HTML', 'Which attribute provides alternative text for an image?', 'title', 'alt', 'name', 'value', 'B', 'alt'],
      ['7', 'HTML', 'Which tag creates an unordered list?', '<ol>', '<li>', '<ul>', '<list>', 'C', '<ul>'],
      ['8', 'HTML', 'Which tag is used to create a table row?', '<td>', '<th>', '<table>', '<tr>', 'D', '<tr>'],
      ['9', 'HTML', 'Which input type is used for an email address?', 'text', 'mail', 'email', 'address', 'C', 'email'],
      ['10', 'HTML', 'Which HTML element contains page metadata and the title?', '<body>', '<head>', '<footer>', '<main>', 'B', '<head>'],
      ['11', 'HTML', 'Which tag is used to play video in a web page?', '<media>', '<movie>', '<video>', '<play>', 'C', '<video>'],
      ['12', 'HTML', 'Which declaration tells the browser to use HTML5?', '<html5>', '<!DOCTYPE html>', '<doctype=5>', "<version html='5'>", 'B', '<!DOCTYPE html>'],
      ['13', 'CSS', 'What does CSS stand for?', 'Computer Style Sheets', 'Cascading Style Sheets', 'Creative Styling System', 'Colorful Style Syntax', 'B', 'Cascading Style Sheets'],
      ['14', 'CSS', 'Which symbol is used to select an element by its ID?', '.', '#', '*', '@', 'B', '#'],
      ['15', 'CSS', 'Which symbol is used to select elements by class?', '#', '.', '&', '!', 'B', '.'],
      ['16', 'CSS', 'Which CSS property changes text colour?', 'font-style', 'background', 'color', 'text-decoration', 'C', 'color'],
      ['17', 'CSS', 'Which property changes the background colour?', 'background-color', 'color', 'bg', 'fill', 'A', 'background-color'],
      ['18', 'CSS', 'Which property controls the size of text?', 'font-size', 'text-size', 'font-weight', 'size', 'A', 'font-size'],
      ['19', 'CSS', 'Which value makes an element a flex container?', 'display: block', 'display: flex', 'position: flex', 'float: flex', 'B', 'display: flex'],
      ['20', 'CSS', "Which property adds space inside an element's border?", 'margin', 'padding', 'outline', 'gap', 'B', 'padding'],
      ['21', 'CSS', "Which property adds space outside an element's border?", 'padding', 'border-spacing', 'margin', 'width', 'C', 'margin'],
      ['22', 'CSS', 'Which CSS rule is commonly used for responsive design at different screen widths?', '@font-face', '@media', '@import', '@keyframes', 'B', '@media'],
      ['23', 'JavaScript', 'JavaScript is mainly used to make web pages:', 'Static only', 'Interactive', 'Printed', 'Encrypted', 'B', 'Interactive'],
      ['24', 'JavaScript', 'Which keyword declares a block-scoped variable that can be reassigned?', 'const', 'let', 'fixed', 'define', 'B', 'let'],
      ['25', 'JavaScript', 'Which keyword declares a variable that cannot be reassigned?', 'var', 'let', 'const', 'static', 'C', 'const'],
      ['26', 'JavaScript', 'Which operator checks value and type equality?', '=', 'Err:520*', 'Err:520*', '!=', 'C', 'Err:520*'],
      ['27', 'JavaScript', 'Which function displays a message in a browser alert box?', 'prompt()', 'alert()', 'console()', 'message()', 'B', 'alert()'],
      ['28', 'JavaScript', 'Which method selects an element by its ID?', 'document.getElementById()', 'document.getClass()', 'window.getId()', 'html.selectId()', 'A', 'document.getElementById()'],
      ['29', 'JavaScript', 'Which array method adds an item to the end?', 'pop()', 'shift()', 'push()', 'unshift()', 'C', 'push()'],
      ['30', 'JavaScript', 'Which statement is used to make a decision based on a condition?', 'repeat', 'if', 'loop', 'break', 'B', 'if'],
      ['31', 'JavaScript', 'Which loop runs while a condition is true?', 'while', 'switch', 'try', 'case', 'A', 'while'],
      ['32', 'JavaScript', 'What does DOM stand for?', 'Document Object Model', 'Data Order Method', 'Digital Ordinance Mode', 'Document Output Map', 'A', 'Document Object Model'],
      ['33', 'JavaScript', 'Which syntax creates an arrow function?', 'function => ()', '() => {}', '-> function', 'func() {}', 'B', '() => {}'],
      ['34', 'JavaScript', 'Which method converts a JSON string into a JavaScript object?', 'JSON.stringify()', 'JSON.parse()', 'JSON.object()', 'JSON.convert()', 'B', 'JSON.parse()'],
      ['35', 'PHP', 'PHP code is commonly executed on which side?', 'Browser only', 'Server side', 'CSS side', 'Database side', 'B', 'Server side'],
      ['36', 'PHP', 'Which opening tag starts PHP code?', '<php>', '<?php', '<script php>', '<?', 'B', '<?php'],
      ['37', 'PHP', 'Which symbol is used before a PHP variable name?', '#', '@', '$', '&', 'C', '$'],
      ['38', 'PHP', 'Which statement outputs text in PHP?', 'echo', 'printline', 'writeText', 'display', 'A', 'echo'],
      ['39', 'PHP', 'Which superglobal is commonly used to collect form data sent with POST?', '$_GET', '$_POST', '$_FORM', '$_DATA', 'B', '$_POST'],
      ['40', 'PHP', 'Which function returns the length of a string?', 'count()', 'strlen()', 'size()', 'length()', 'B', 'strlen()'],
      ['41', 'PHP', 'Which operator concatenates strings in PHP?', '+', '&', '.', '*', 'C', '.'],
      ['42', 'PHP', 'Which function can start a PHP session?', 'session_start()', 'start_session()', 'beginSession()', 'session_open()', 'A', 'session_start()'],
      ['43', 'React', 'React is primarily a library for building:', 'Databases', 'User interfaces', 'Operating systems', 'Networks', 'B', 'User interfaces'],
      ['44', 'React', 'What is a reusable piece of UI in React called?', 'Component', 'Module table', 'Query', 'Route file', 'A', 'Component'],
      ['45', 'React', 'Which syntax is commonly used to describe UI in React?', 'JXSS', 'JSX', 'SQLX', 'HTML++', 'B', 'JSX'],
      ['46', 'React', 'Which hook is used to add state to a function component?', 'useRoute', 'useState', 'useStyle', 'useHTML', 'B', 'useState'],
      ['47', 'React', 'Which hook is commonly used for side effects?', 'useEffect', 'useClass', 'useDOM', 'useFetchOnly', 'A', 'useEffect'],
      ['48', 'React', 'What is the purpose of props?', 'Store database tables', 'Pass data to components', 'Style the browser', 'Start a server', 'B', 'Pass data to components'],
      ['49', 'React', 'In React, what is the usual way to update state?', 'Change the DOM manually', 'Use the state setter function', 'Refresh the browser', 'Edit the HTML file', 'B', 'Use the state setter function'],
      ['50', 'React', 'Why should list items have a key prop?', 'To encrypt each item', 'To help React identify items', 'To add CSS', 'To create a database key', 'B', 'To help React identify items'],
      ['51', 'React', 'Which command is commonly used to start a Vite React development server?', 'npm run dev', 'npm run database', 'git start', 'php serve', 'A', 'npm run dev'],
      ['52', 'React', 'What does SPA commonly stand for?', 'Single Page Application', 'Server Program Access', 'Style Page Attribute', 'Simple PHP App', 'A', 'Single Page Application'],
      ['53', 'Express.js', 'Express.js is a framework commonly used with:', 'Node.js', 'PHP', 'Java applets', 'CSS', 'A', 'Node.js'],
      ['54', 'Express.js', 'Express is mainly used to build:', 'Backend web servers and APIs', 'Image files', 'Operating systems', 'Spreadsheets', 'A', 'Backend web servers and APIs'],
      ['55', 'Express.js', 'Which method handles an HTTP GET request in Express?', 'app.fetch()', 'app.get()', 'app.read()', 'app.select()', 'B', 'app.get()'],
      ['56', 'Express.js', 'Which method handles an HTTP POST request?', 'app.post()', 'app.sendFileOnly()', 'app.push()', 'app.create()', 'A', 'app.post()'],
      ['57', 'Express.js', 'What is middleware in Express?', 'A function that can process requests and responses', 'A CSS theme', 'A database table', 'A browser extension', 'A', 'A function that can process requests and responses'],
      ['58', 'Express.js', 'Which object commonly contains route parameters?', 'req.params', 'res.params', 'app.paramsOnly', 'http.body', 'A', 'req.params'],
      ['59', 'Express.js', 'Which command commonly installs Express in a Node project?', 'npm install express', 'pip install express', 'composer require express', 'git install express', 'A', 'npm install express'],
      ['60', 'Express.js', 'Which response method sends JSON from an Express route?', 'res.json()', 'res.html()', 'req.json()', 'app.json()', 'A', 'res.json()'],
      ['61', 'MySQL', 'MySQL is a:', 'Programming language', 'Relational database management system', 'Web browser', 'CSS framework', 'B', 'Relational database management system'],
      ['62', 'MySQL', 'Which language is commonly used to query MySQL?', 'HTML', 'SQL', 'CSS', 'XML', 'B', 'SQL'],
      ['63', 'MySQL', 'Which SQL command retrieves data from a table?', 'GET', 'SELECT', 'FETCHALL', 'OPEN', 'B', 'SELECT'],
      ['64', 'MySQL', 'Which SQL command adds a new row to a table?', 'INSERT', 'UPDATE', 'ALTER', 'DROP', 'A', 'INSERT'],
      ['65', 'MySQL', 'Which clause filters rows based on a condition?', 'ORDER BY', 'WHERE', 'GROUP', 'TABLE', 'B', 'WHERE'],
      ['66', 'MySQL', 'Which key uniquely identifies each row in a table?', 'Foreign key', 'Primary key', 'Duplicate key', 'Search key', 'B', 'Primary key'],
      ['67', 'MySQL', 'Which command changes existing records?', 'INSERT', 'UPDATE', 'CREATE', 'SELECT', 'B', 'UPDATE'],
      ['68', 'MySQL', 'Which command removes a table and its structure?', 'DELETE ROW', 'DROP TABLE', 'CLEAR TABLE', 'REMOVE DATABASE', 'B', 'DROP TABLE'],
      ['69', 'PostgreSQL', 'PostgreSQL is a:', 'Relational database system', 'Web browser', 'Programming editor', 'CSS library', 'A', 'Relational database system'],
      ['70', 'PostgreSQL', 'Which command is used to retrieve rows in PostgreSQL?', 'SELECT', 'DISPLAY', 'READ TABLE', 'SHOW ROWS ONLY', 'A', 'SELECT'],
      ['71', 'PostgreSQL', 'Which tool is commonly provided as a graphical interface for PostgreSQL?', 'pgAdmin', 'Photoshop', 'Figma', 'Notepad', 'A', 'pgAdmin'],
      ['72', 'PostgreSQL', 'Which data type stores true or false values?', 'TEXT', 'BOOLEAN', 'DATE', 'SERIAL', 'B', 'BOOLEAN'],
      ['73', 'PostgreSQL', 'Which clause sorts query results?', 'SORT', 'ORDER BY', 'ARRANGE', 'SEQUENCE', 'B', 'ORDER BY'],
      ['74', 'PostgreSQL', 'Which SQL command creates a new table?', 'MAKE TABLE', 'NEW TABLE', 'CREATE TABLE', 'ADD TABLE', 'C', 'CREATE TABLE'],
      ['75', 'Web Basics', 'What is a web browser used for?', 'To view and interact with websites', 'To compile databases only', 'To create hardware', 'To manage electricity', 'A', 'To view and interact with websites'],
      ['76', 'Web Basics', 'What does URL stand for?', 'Uniform Resource Locator', 'Universal Record Link', 'User Routing Language', 'Unified Reference List', 'A', 'Uniform Resource Locator'],
      ['77', 'Web Basics', 'Which protocol is commonly used to transfer web pages?', 'HTTP', 'FTP only', 'SMTP', 'SSH only', 'A', 'HTTP'],
      ['78', 'Web Basics', 'What does HTTPS add to HTTP?', 'A larger screen', 'Encrypted communication using TLS', 'A database', 'A programming language', 'B', 'Encrypted communication using TLS'],
      ['79', 'Web Basics', 'What does frontend development focus on?', 'The user-facing part of an application', 'Only database backups', 'Server hardware', 'Network cables', 'A', 'The user-facing part of an application'],
      ['80', 'Web Basics', 'What does backend development commonly handle?', 'Server-side logic and data processing', 'Only page colours', 'Monitor settings', 'Keyboard input only', 'A', 'Server-side logic and data processing'],
      ['81', 'Web Basics', 'What is an API commonly used for?', 'Allowing software systems to communicate', 'Making images smaller only', 'Replacing a browser', 'Formatting a hard disk', 'A', 'Allowing software systems to communicate'],
      ['82', 'Web Basics', 'What does responsive web design mean?', 'The layout adapts to different screen sizes', 'The page always reloads', 'The site works only on phones', 'The website has audio', 'A', 'The layout adapts to different screen sizes'],
      ['83', 'Cloud', 'What is cloud computing?', 'Using computing resources over a network, typically the internet', 'Storing files only on paper', 'A type of keyboard', 'A programming language', 'A', 'Using computing resources over a network, typically the internet'],
      ['84', 'Cloud', 'Which is an example of a cloud storage service?', 'Amazon S3', 'HTML', 'React', 'Git', 'A', 'Amazon S3'],
      ['85', 'Cloud', 'What does IaaS stand for?', 'Internet as a Service', 'Infrastructure as a Service', 'Integration and Application Software', 'Information at a Server', 'B', 'Infrastructure as a Service'],
      ['86', 'Cloud', 'What does SaaS stand for?', 'Software as a Service', 'Storage as a Server', 'System and Security', 'Software at a Site', 'A', 'Software as a Service'],
      ['87', 'Cloud', 'Which is a common benefit of cloud computing?', 'Scalability', 'No internet is ever needed', 'No security is required', 'Hardware cannot fail', 'A', 'Scalability'],
      ['88', 'Cloud', 'What is cloud deployment?', 'Making an application available on cloud infrastructure', 'Writing CSS locally', 'Creating a logo', 'Printing source code', 'A', 'Making an application available on cloud infrastructure'],
      ['89', 'Cloud', 'Which of these is a major cloud platform?', 'Microsoft Azure', 'HTML5', 'jQuery', 'GitHub Desktop', 'A', 'Microsoft Azure'],
      ['90', 'Cloud', 'What does a cloud virtual machine provide?', 'A software-based computer running on physical infrastructure', 'A physical notebook', 'A web design template', 'A database query', 'A', 'A software-based computer running on physical infrastructure'],
      ['91', 'GitHub', 'GitHub is mainly used to host and collaborate on:', 'Git repositories', 'Video calls', 'Operating systems', 'Email inboxes', 'A', 'Git repositories'],
      ['92', 'GitHub', 'What is Git?', 'A version control system', 'A database', 'A web browser', 'A cloud storage protocol', 'A', 'A version control system'],
      ['93', 'GitHub', 'Which command copies a remote repository to your computer?', 'git clone', 'git push', 'git merge', 'git status', 'A', 'git clone'],
      ['94', 'GitHub', 'Which command records staged changes in a local repository?', 'git commit', 'git pull', 'git fetch', 'git branch', 'A', 'git commit'],
      ['95', 'GitHub', 'Which command sends local commits to a remote repository?', 'git push', 'git status', 'git init', 'git log', 'A', 'git push'],
      ['96', 'GitHub', 'What is a branch in Git used for?', 'Working on changes separately from other lines of development', 'Deleting all project files', 'Hosting a website only', 'Changing a database password', 'A', 'Working on changes separately from other lines of development'],
      ['97', 'GitHub', 'What is a pull request commonly used for?', 'Proposing and reviewing code changes before merging', 'Installing Node.js', 'Creating a CSS selector', 'Starting a database', 'A', 'Proposing and reviewing code changes before merging'],
      ['98', 'GitHub', 'What is a README file commonly used for?', 'Explaining a project and how to use it', 'Storing passwords', 'Running the database', 'Defining browser colours', 'A', 'Explaining a project and how to use it'],
      ['99', 'Cloud', 'Which cloud service model provides a ready-to-use application over the internet?', 'IaaS', 'PaaS', 'SaaS', 'LAN', 'C', 'SaaS'],
      ['100', 'GitHub', 'Which file is commonly used to tell Git which files or folders to ignore?', 'package.json', '.gitignore', 'index.html', 'README.lock', 'B', '.gitignore'],
    ],
  },
];

// Also generate a real .xlsx file on disk for QA upload testing
const wb = XLSX.utils.book_new();
for (const s of WORKBOOK_SHEETS) {
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(s.rows), s.name);
}
XLSX.writeFile(wb, path.resolve(__dirname, 'RSR_Tech_Official_Question_Bank.xlsx'));

async function main() {
  console.log('Analyzing official workbook...');
  const analysis = await analyzeSheetsObject(WORKBOOK_SHEETS, 'RSR_Tech_Official_Question_Bank.xlsx');
  console.log('Analysis Summary:', JSON.stringify(analysis.summary, null, 2));

  const commitRes = await commitAnalyzedBatch(analysis, 1);
  console.log('Commit Result:', JSON.stringify(commitRes, null, 2));

  if (!commitRes.already_imported) {
    // Build formatted instructions from Test Instructions worksheet
    const instText = Object.entries(analysis.instructions)
      .map(([k, v]) => `• ${k}: ${v}`)
      .join('\n');

    // Create the 8 dedicated Category Examinations using ONLY the imported workbook questions in original sequence
    const [categories] = await mysqlPool.query('SELECT id, name FROM programming_categories ORDER BY id ASC');
    for (const cat of categories) {
      const [qRows] = await mysqlPool.query(
        `SELECT id, marks FROM questions
         WHERE category_id = ? AND import_batch_id = ? AND is_active = 1 AND review_status = 'approved'
         ORDER BY source_question_no ASC`,
        [cat.id, commitRes.batch_id]
      );
      if (qRows.length === 0) continue;

      const totalMarks = qRows.reduce((s, r) => s + Number(r.marks), 0);
      const passingMarks = Number((totalMarks * 0.5).toFixed(2));
      const examTitle = `${cat.name} Examination`;

      const [exIns] = await mysqlPool.query(
        `INSERT INTO examinations (
          institution_id, created_by, category_id, title, description, instructions,
          difficulty_filter, total_questions, duration_minutes, total_marks, passing_marks,
          negative_marking_enabled, randomize_questions, randomize_options, attempt_limit,
          instant_result, show_explanations, certificate_enabled, certificate_min_percentage,
          is_practice, status
        ) VALUES (1, 1, ?, ?, ?, ?, 'Beginner', ?, 60, ?, ?, 0, 0, 0, 3, 1, 1, 1, 60.00, 0, 'active')`,
        [
          cat.id,
          examTitle,
          `Official ${cat.name} examination imported from RSR TECH Question Bank (${qRows.length} questions).`,
          instText,
          qRows.length,
          totalMarks,
          passingMarks,
        ]
      );

      for (let i = 0; i < qRows.length; i += 1) {
        await mysqlPool.query(
          'INSERT INTO examination_questions (examination_id, question_id, sort_order) VALUES (?, ?, ?)',
          [exIns.insertId, qRows[i].id, i + 1]
        );
      }

      // Assign to CSE-2026-A batch (batch_id = 1)
      await mysqlPool.query(
        'INSERT INTO examination_assignments (examination_id, batch_id, assigned_by) VALUES (?, 1, 1)',
        [exIns.insertId]
      );
      console.log(`Created & assigned "${examTitle}" with ${qRows.length} questions (${totalMarks} marks).`);
    }
  }

  await mysqlPool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
