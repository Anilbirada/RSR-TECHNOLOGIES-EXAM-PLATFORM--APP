const path = require('path');
const XLSX = require(path.resolve(__dirname, '../../backend-express/node_modules/xlsx'));
require(path.resolve(__dirname, '../../backend-express/node_modules/dotenv')).config({
  path: path.resolve(__dirname, '../../backend-express/.env'),
});
const { mysqlPool } = require('../../backend-express/src/config/db');
const { importRosterFromSheets } = require('../../backend-express/src/services/rosterImportService');

const TEAM_ROWS = [
  ['Batch No.', 'Team Status', 'Timestamp', 'Team Name', 'Student 1 - Name', 'Student 1 - USN', 'Student 2 - Name', 'Student 2 - USN', 'Student 3 - Name', 'Student 3 - USN', 'Team Leader Name', 'Acknowledgement', 'Project Title', 'Mentor'],
  ['1', 'Confirmed', '9/19/2026 23:23:30', 'Team Nexus', 'Shriya Sriram', '1DT25IS141', 'Shaarvari', '1DT25IS128', 'Shrutha', 'Lateral entry', 'Shriya Sriram', 'Yes', 'Network Intrusion Detection System', 'Vishwa'],
  ['2', 'Confirmed', '9/20/2026 13:54:30', 'Algo Rhythms', 'Amulya Meti', '1DT25IS017', 'Divya K R', '1DT25IS056', 'Amulya 0', '1DT25IS018', 'Amulya Meti', 'Yes', 'Smart Canteen Ordering and Queue Management System', 'Vishwa'],
  ['3', 'Confirmed', '9/20/2026 14:35:04', 'TriCore', 'Varshitha C S', '1DT25IS161', 'Vaishnavi', '1DT25IS159', 'Varsha Shekar', '1DT25IS160', 'Varshitha C S', 'Yes', 'StudentSphere', 'Vishwa'],
  ['4', 'Confirmed', '9/20/2026 22:01:15', 'Still Alive', 'Charan Tejas V', '1DT25IS046', 'Aditya Nayak', '1DT25IS008', 'Arvind Reddy', '1DT25IS033', 'Arvind Reddy', 'Yes', 'Smart Activity Recommendation System', 'Vishwa'],
  ['5', 'Confirmed', '9/20/2026 22:53:12', 'Trimern', 'Rishika kirana kumar', '1DT25IS117', 'Laxmi Manur', '1DT25IS081', 'Hiya karjee', '1DT25IS067', 'Rishika kirana kumar', 'Yes', 'Library Management System', 'Vishwa'],
  ['6', 'Confirmed', '9/21/2026 9:53:25', 'Neuronix', 'Mahesh', '1DT25IS083', 'Prateek', '1DT25IS106', 'Naman', '1DT25IS092', 'Naman', 'Yes', 'Urban Agriculture Planner', 'Venkat'],
  ['7', 'Confirmed', '9/21/2026 9:53:44', 'Fastrack Coders', 'Kalesh P H', '1DT25IS073', 'Maruthi G K', '1DT25IS085', 'Prashanth S', '1DT25IS105', 'Kalesh P H', 'Yes', 'Blood Donor Management System', 'Venkat'],
  ['8', 'Confirmed', '9/21/2026 9:55:10', 'Code Crakers', 'Madankumar P', '1DT25IS082', 'Sadanandagouda B R', '1DT25IS120', 'Preetam', '1DT25IS109', 'Madankumar', 'Yes', 'Food order web application', 'Venkat'],
  ['9', 'Confirmed', '9/21/2026 10:40:51', 'Arachnocode', 'HRIDAY SINGHAL', '1DT25IS068', 'P PREM AKARSH', '1DT25IS099', 'Nikhil Patil', '1DT25IS095', 'Nikhil Patil', 'Yes', 'CampusPulse', 'Venkat'],
  ['10', 'Confirmed', '9/21/2026 11:17:59', 'Eventra', 'Arya Ram G', '1DT25IS034', 'Gagana E L', '1DT25IS061', 'Chethan H N', '1DT25IS048', 'Gagana E L', 'Yes', 'College Event Management System', 'Venkat'],
  ['11', 'Confirmed', '9/21/2026 11:18:48', 'RetrieveX', 'Adarsh Nayak', '1DT25IS007', 'Abhinav D', '1DT25IS005', 'Dyan shetty', '1DT25IS058', 'Abhinav D', 'Yes', 'College Lost and Found Portal', 'Shraddha'],
  ['12', 'Confirmed', '9/21/2026 11:32:31', 'Synergy Squad', 'Sinchana C. Sagar', '1DT25IS143', 'Sumedha', '1DT25IS149', 'Vasundhara S. Bhat', '1DT25IS162', 'Sumedha', 'Yes', 'College Lost-and-Found Portal', 'Shraddha'],
  ['13', 'Confirmed', '9/21/2026 11:42:00', 'TechNova', 'Vinay P kulakarni', '1DT25IS167', 'Sanjaya H R', '1DT25IS125', 'Shravanakumar Alagundagi', '1DT25IS136', 'Shravanakumar Alagundagi', 'Yes', 'AI-Based Crop Disease Detection', 'Shraddha'],
  ['14', 'Confirmed', '9/21/2026 11:56:44', 'Vertex', 'Dev Sharma', '1DT25IS053', 'Anshika', '1DT25IS026', 'Anushka Singh', '1DT25IS029', 'Dev Sharma', 'Yes', 'JobWise', 'Shraddha'],
  ['15', 'Confirmed', '9/21/2026 12:03:58', 'Diet_Code', 'Tanishk kumar sharma', '1DT25IS152', 'Saumil Shikhar', '1DT25IS127', 'Veer Pratap', '1DT25IS163', 'Tanishk kumar sharma', 'Yes', 'FloodLens', 'Shraddha'],
  ['16', 'Confirmed', '9/21/2026 12:46:45', 'Code Craft', 'Shriya PT', '1DT25IS140', 'Sonal', '1DT25IS146', 'Shreya MK', '1DT25IS138', 'Shriya PT', 'Yes', 'Malicious URL Detector', 'Anil'],
  ['17', 'Confirmed', '9/21/2026 13:47:38', 'AAA TechCore', 'Anagha HR', '1DT25IS019', 'Ankitha A', '1DT25IS025', 'Anagha R Hegde', '1DT25IS020', 'Anagha HR', 'Yes', 'Smart Placement Readiness Analyser', 'Anil'],
  ['18', 'Confirmed', '9/21/2026 17:14:15', 'Tech titans', 'Moulya S', '1DT25IS090', 'Keerti S kupsad', '1DT25IS074', 'Nakshatra N', '1DT25IS091', 'Moulya S', 'Yes', 'Leftover Chef Recipe web', 'Anil'],
  ['19', 'Confirmed', '9/21/2026 18:03:02', 'The Debuggers', 'Yashwanth S', '1DT25IS175', 'Shashank Gowda K B', '1DT25IS131', 'Suthej M P', '1DT25IS151', 'Shashank Gowda K B', 'Yes', 'Expense Tracker', 'Anil'],
  ['20', 'Confirmed', '9/21/2026 18:33:31', 'Trispark', 'Chimmani Jyoshini', '1DT25IS049', 'Chandrakala', '1DT25IS045', 'Bhuvana H', '1DT25IS063', 'Bhuvana H', 'Yes', 'AI code error explainer', 'Anil'],
  ['21', 'Confirmed', '9/21/2026 18:35:03', 'Team Rookie', 'R.Deepa mahesh babu', '1DT25IS112', 'Purvi gunn', '1DT25IS111', 'Madiha sultana. S', 'Diplomo', 'Madiha sultana. S', 'Yes', 'Online Pharmacy', 'Shreedhar'],
  ['22', 'Confirmed', '9/21/2026 19:06:50', 'Virtu Build', 'Rakshitha R Gowda', '1DT25IS114', 'Sai Likhit', '1DT25IS097', 'Modini siri', '1DT25IS089', 'Sai Likhit', 'Yes', 'SMART BUILDING DIGITAL TWIN', 'Shreedhar'],
  ['23', 'Confirmed', '9/21/2026 19:07:29', 'Code & Pray', 'Utkarsh Raj', '1DT25IS156', 'Subhranshu Kumar', '1DT25IS148', 'S A mohammed Faizan', "Lateral Entry ( Haven't got USN)", 'Subhranshu Kumar', 'Yes', 'Smart City Problem Reporter', 'Shreedhar'],
  ['24', 'Confirmed', '9/21/2026 19:10:20', 'Nextgen coders', 'Eshika S Punmiya', 'IDT25IS059', 'Bhoomika S', 'IDT25IS041', 'Anish kumar', 'IDT25IS024', 'Eshika S Punmiya', 'Yes', 'Real estate property management', 'Shreedhar'],
  ['25', 'Confirmed', '9/21/2026 19:25:29', 'Bitstream', 'Mithun A', '1DT25IS088', 'Prathith HV', '1DT25IS107', 'Krishna J', '1DT25IS070', 'Mithun A', 'Yes', 'Drone delivery', 'Shreedhar'],
  ['26', 'Confirmed', '9/21/2026 19:44:32', 'COGNITARA', 'ANUNAI SINGH SUMAN', '1DT25IS028', 'DIWAKAR GUPTA', '1DT25IS057', 'ARPIT KUMAR', '1DT25IS031', 'ANUNAI SINGH SUMAN', 'Yes', 'Adaptive Learning Intervention', 'Manjunath'],
  ['27', 'Confirmed', '9/21/2026 20:05:08', 'VisionCraft', 'Shankaramurthy I S', '1DT25IS130', 'Shashidhara S Bhat', '1DT25IS132', 'Vithesh V', '1DT25IS169', 'Vithesh V', 'Yes', 'Personal Data Security', 'Manjunath'],
  ['28', 'Confirmed', '9/21/2026 20:43:21', 'Think and Build', 'VAISHNAV V', '1DT25IS158', 'SUMUKH B R', '1DT25IS150', 'SHRAVANA RAVI NAGUR', '1DT25IS135', 'SUMUKH B R', 'Yes', 'Level Up', 'Manjunath'],
  ['29', 'Confirmed', '9/21/2026 21:25:03', 'Vertex', 'Lakshmi A G', '1DT25IS080', 'Mamtha V R', 'Lateral entry', 'Roopa H', 'IDT25IS119', 'Lakshmi A G', 'Yes', 'Plant Disease Detector', 'Manjunath'],
  ['30', 'Confirmed', '9/21/2026 21:25:27', 'Parallel Minds', 'Yashasvi', '1DT25IS172', 'Shreya', '1DT25IS137', 'Shraddha', '1DT25IS134', 'Shreya', 'Yes', 'Lost and found smart campus', 'Manjunath'],
  ['31', 'Confirmed', '9/21/2026 21:28:12', 'Recursive Minds', 'THANEESHA.S', '1DT25IS154', 'TRIVENI', '1DT25IS155', 'VENNELA.H', '1DT25IS165', 'Triveni', 'Yes', 'AI based resume analyzer', 'Prakash'],
  ['32', 'Confirmed', '9/21/2026 21:34:42', 'Tech Warriors', 'Kishan K C', '1DT25IS075', 'Komala B Yathiraju', '1DT25IS076', 'Lahari S', '1DT25IS079', 'Kishan K C', 'Yes', 'SkillSwap', 'Prakash'],
  ['33', 'Confirmed', '9/21/2026 21:51:16', 'TRUE IMPACT', 'Shekhu Singh Rana', '1DT25IS133', 'Vaibhav Kumar', '1DT25IS157', 'Yash Prakash Singh', '1DT25IS171', 'Shekhu Singh Rana', 'Yes', 'Zero-Config Device Discovery', 'Prakash'],
  ['34', 'Confirmed', '9/21/2026 21:59:42', 'Parallel minds', 'Sanjana S', '1DT25IS123', 'K S Zuffin Parvez', '1DT25IS072', 'Nandan gowda A', '1DT25IS094', 'Sanjana S', 'Yes', 'AI-Based Skill Assessment Platform', 'Prakash'],
  ['35', 'Confirmed', '9/21/2026 22:01:01', 'THE UNLISTED', 'SANJANA A U', '1DT25IS122', 'MOHAN M GOWDA', '1DT25IS113', 'PAVAN', 'Diploma', 'SANJANA A U', 'Yes', 'PET CARE', 'Prakash'],
  ['36', 'Confirmed', '9/21/2026 22:01:38', 'Tricode', 'J.Vandana', '1DT25IS069', 'Sanika K Gowda', '1DT25IS121', 'Namratha G N', '1DT25IS093', 'J.VANDANA', 'Yes', 'Accident Detection System', 'Shivaprabhu'],
  ['37', 'Confirmed', '9/21/2026 22:01:51', 'TraceX', 'C M Bhavana', '1DT25IS042', 'Amrutha Shravani J', '1DT25IS016', 'Gagana Shri M', '1DT25IS062', 'Amrutha Shravani J', 'Yes', 'Multimodal Lost and Found', 'Shivaprabhu'],
  ['38', 'Confirmed', '9/21/2026 22:11:28', 'Evangelion', 'Aneesha Manjunath Naik', '1DT25IS023', 'Ananya Prasannakumar', '1DT25IS022', 'Bhanu Sanjana B', '1DT25IS039', 'Ananya Prasannakumar', 'Yes', 'Café Finder with JavaScript', 'Shivaprabhu'],
  ['39', 'Confirmed', '9/21/2026 22:14:24', 'ALPHA CODERS', 'MAYANK RAJ', '1DT25IS086', 'NITHIN N', '1DT25IS096', 'ROHIT', '1DT25IS118', 'NITHIN N', 'Yes', 'HabitFlow', 'Shivaprabhu'],
  ['40', 'Confirmed', '9/21/2026 22:23:30', 'Trinity', 'Pranav', '1DT25IS104', 'Pratik', '1DT25IS108', 'Puneet', '1DT25IS110', 'Pranav', 'Yes', 'CampusGuide', 'Shivaprabhu'],
  ['41', 'Confirmed', '9/21/2026 22:29:00', 'OT3', 'Anwita Kashyap', '1DT25IS030', 'Ahad Ansari', '1DT25IS009', 'Abu faran Ali', '1DT25IS006', 'Anwita Kashyap', 'Yes', 'Interactive web based game', 'Pragati'],
  ['42', 'Confirmed', '9/21/2026 22:55:50', 'Web weavers', 'Pallavi', '1DT25IS100', 'Pavithra G', '1DT25IS101', 'Sanjana Trivikram Shanbhag', '1DT25IS124', 'Sanjana', 'Yes', 'Online voting system', 'Pragati'],
  ['43', 'Confirmed', '9/21/2026 23:08:09', 'Dynamic Duo’s', 'Prachi Mishra', '1DT25IS102', 'Manya.H.R', '1DT25IS084', 'Na', 'Na', 'Manya', 'Yes', 'Smart College Resource Booking', 'Pragati'],
  ['44', 'Confirmed', '9/21/2026 23:12:10', 'CODE OASIS', 'BHASKAR', '1DT25IS040', 'ABDUL RAHMAN KHAN', '1DT25IS004', 'ARYAN DRAVID MISHRA', '1DT25IS035', 'BHASKAR', 'Yes', 'SMART HOSPITAL PATIENT MANAGEMENT', 'Pragati'],
  ['45', 'Confirmed', '9/21/2026 23:15:15', 'Lost2Found', 'Sinchana SM', '1DT25IS145', 'Yashwanth M', '1DT25IS174', 'Srujan Ramesh', '1DT25IS147', 'Yashwanth M', 'Yes', 'SmartCare', 'Pragati'],
  ['46', 'Confirmed', '9/21/2026 23:20:08', 'Career Catalysts', 'Aishwarya S', '1DT25IS010', 'Anu HK', '1DT25IS027', 'Ananya Gowda', '1DT25IS021', 'Aishwarya S', 'Yes', 'Student Opportunity Platform', 'Manoj'],
  ['47', 'Confirmed', '9/21/2026 23:38:15', 'Career Catalysts', 'Aishwarya S', '1DT25IS010', 'Anu HK', '1DT25IS027', 'Ananya Gowda', '1DT25IS021', 'Aishwarya S', 'Yes', 'Student Opportunity Platform', 'Manoj'],
  ['48', 'Confirmed', '9/21/2026 23:45:00', 'TECH ALCHEMISTS', 'CHAUDHARY ASHISH KESHAV', '1DT25IS047', 'ABDUL RAHMAN', '1DT25IS003', 'ATHRAV TAVANAKKE', '1DT25IS037', 'CHAUDHARY ASHISH KESHAV', 'Yes', 'SMART CANTEEN ORDERING SYSTEM', 'Manoj'],
  ['49', 'Confirmed', '9/21/2026 23:48:05', 'Nexora', 'Kruthi R Kumar', '1DT25IS078', 'Risheek', '1DT25IS116', 'Ramitha S', '1DT25IS115', 'Ramitha S', 'Yes', 'CivicSOS', 'Manoj'],
  ['50', 'Confirmed', '9/25/2026 18:36:35', 'Phoenix', 'Sinchana Adiga', '1DT25IS144', 'Shreya P Sunkar', '1DT25IS139', 'Tanishka Hangargi', '1DT25IS153', 'Sinchana Adiga', 'Yes', 'Civic Issue Reporting', 'Manoj'],
  ['51', 'Confirmed', '9/25/2026 18:52:10', 'DESIGN DYNAMOS', 'A.VISHWAS', '1DT25IS001', 'DHYAN K', '1DT25IS055', 'GAGAN K', '1DT25IS060', 'A.VISHWAS', 'Yes', 'Campus Problem Reporting', 'Gayathri'],
  ['52', 'Confirmed', '9/25/2026 18:56:51', 'Spark minds', 'Vinay Gowda BN', '1DT25IS166', 'Venkatesh Reddy B', '1DT25IS164', 'Virupaksha Gouda Mali patil', '1DT25IS168', 'Vinay Gowda BN', 'Yes', 'DiseaseGuide', 'Gayathri'],
  ['53', 'Confirmed', '9/25/2026 19:02:29', 'StackTrace', 'K M Vibhav', '1DT25IS071', 'Minam Ahmad Jan', '1DT25IS087', 'Krishan Kumar Rajak', '1DT25IS077', 'Minam Ahmad Jan', 'Yes', 'Smart Parking System', 'Gayathri'],
  ['54', 'Needs Attention', '9/25/2026 19:15:10', 'Levels', 'Yasar afraz', '1DT25IS170', '.', '.', '.', '.', '.', 'No', 'Smart Classroom Attendance System', 'Gayathri'],
  ['55', 'Confirmed', '9/25/2026 19:37:05', 'Tech healers!!', 'C ROHINI SAI', 'IDT25ISO43', 'VINDHYA .H', '1DT25IS064', 'ASHWINI DONI', '1DT25IS036', 'VINDHYA .H', 'Yes', 'Personal health manager', 'Gayathri'],
  ['56', 'Confirmed', '9/25/2026 19:42:55', 'CodeCrafters', 'AJAY S R', '1DT25IS011', 'Dheena', '1DT25IS052', 'GAGAN GOWDA', '26UGDT1377', 'AJAY S R', 'Yes', 'Smart Parking Management System', 'Priya'],
  ['57', 'Confirmed', '9/25/2026 19:43:40', 'Insight Edge', 'Amruta shravani J', '1DT25IS016', 'C M Bhavana', '1DT25IS042', 'Gaganashri M', '1DT25IS062', 'Amruta shravani J', 'Yes', 'Decision lens', 'Priya'],
  ['58', 'Confirmed', '9/25/2026 19:43:53', 'INOVEX', 'Akshobhya KG Hebbar', '1DT25ISO14', 'D Tarun', '1DT25ISO51', 'Harsha R', '1DT25ISO65', 'Akshobhya KG Hebbar', 'Yes', 'BloodConnect', 'Priya'],
  ['59', 'Confirmed', '9/25/2026 19:44:29', 'Code Crafters', 'Adhyayan Yadav', 'Akash J', 'Arun', '26UGDT1355', '1DT25IS012', '26UGDT1330', 'AKASH', 'Yes', 'AI- based Plant disease detection', 'Priya'],
  ['60', 'Confirmed', '9/25/2026 20:00:32', 'Ctrl+Alt+Elite', 'Dhanush Gowda M K', '1DT25IS054', 'Basavaraj Swamy', '1DT25IS038', 'Arvind Basavaraj Doddagoudar', '1DT25IS032', 'Dhanush Gowda M K', 'Yes', 'Smart Parking System', 'Priya'],
  ['61', 'Confirmed', '9/30/2026 11:33:28', 'Code Crackers', 'Madan Kumar', '1DT25IS082', 'Preetham S', '1DT25IS109', 'Prajwal S G', '1DT25IS103', 'Madan Kumar', 'Yes', 'Food management', 'Manoj'],
  ['62', 'Confirmed', '9/30/2026 20:57:48', 'Code crakers', 'Sadanandagouda B R', '1DT25IS120', 'Madan', '1DT25IS082', 'Preetham', '1DT25IS109', 'Madan', 'Yes', 'Food order web application', 'Manoj'],
  ['63', '', '', 'RouteX', 'Akshitha G S', '1DT25IS013', 'Chandana N', '1DT25IS044', 'Jeevan T G', 'Lateral Entry', 'Jeevan T G', '', 'Smart traffic management', 'Anil'],
];

const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(TEAM_ROWS), 'Project Teams');
XLSX.writeFile(wb, path.resolve(__dirname, 'DSATM_Student_Teams_Roster.xlsx'));

async function main() {
  console.log('Importing DSATM Student Teams Roster...');
  const res = await importRosterFromSheets([{ name: 'Project Teams', rows: TEAM_ROWS }], 'DSATM_Student_Teams_Roster.xlsx', 1, 1, 1);
  console.log('Roster Import Result:', JSON.stringify({
    total_student_slots: res.total_student_slots,
    imported_count: res.imported_count,
    duplicate_count: res.duplicate_count,
    flagged_count: res.flagged_count,
  }, null, 2));

  // Ensure Master 100-Question Examination exists
  const [existingMaster] = await mysqlPool.query(
    "SELECT id, title FROM examinations WHERE is_master_exam = 1 LIMIT 1"
  );
  let masterExamId;
  if (existingMaster.length) {
    masterExamId = existingMaster[0].id;
    console.log('Master exam already exists:', masterExamId, existingMaster[0].title);
  } else {
    const [qRows] = await mysqlPool.query(
      `SELECT q.id, q.source_question_no, q.title, q.statement, q.code_snippet, q.marks, q.negative_marks,
              q.difficulty, q.question_format, t.name AS topic_name, pc.name AS category_name
       FROM questions q
       JOIN topics t ON t.id = q.topic_id
       JOIN programming_categories pc ON pc.id = q.category_id
       WHERE q.is_active = 1 AND q.review_status IN ('approved', 'unmapped')
       ORDER BY COALESCE(q.source_question_no, 9999) ASC, q.id ASC
       LIMIT 100`
    );
    const qIds = qRows.map((q) => q.id);
    const [optRows] = await mysqlPool.query(
      'SELECT id, question_id, option_label, option_text, sort_order FROM question_options WHERE question_id IN (?) ORDER BY sort_order ASC, id ASC',
      [qIds]
    );
    const optMap = new Map();
    optRows.forEach((o) => {
      if (!optMap.has(o.question_id)) optMap.set(o.question_id, []);
      optMap.get(o.question_id).push(o);
    });
    const snapshot = qRows.map((q, idx) => ({ ...q, question_number: idx + 1, options: optMap.get(q.id) || [] }));
    const totalMarks = qRows.reduce((s, q) => s + Number(q.marks || 1), 0);
    const instructions = [
      `• Total questions: ${qRows.length}`,
      '• Options per question: 4',
      '• Duration: 60 minutes (Server-controlled)',
      `• Maximum marks: ${totalMarks}; Passing marks: ${(totalMarks * 0.5).toFixed(0)}`,
      '• Attempts: 1 attempt per student; Question order fixed (1 to 100)',
      '• Full-screen mode is required; tab switches and focus loss are logged',
    ].join('\n');

    const [ins] = await mysqlPool.query(
      `INSERT INTO examinations (
        institution_id, created_by, category_id, title, description, instructions, published_snapshot_json,
        difficulty_filter, total_questions, duration_minutes, total_marks, passing_marks,
        negative_marking_enabled, randomize_questions, randomize_options,
        require_fullscreen, require_camera, require_microphone, require_screenshare,
        max_violations, auto_submit_on_violation, allow_previous,
        attempt_limit, instant_result, show_explanations, certificate_enabled,
        is_practice, is_master_exam, status
      ) VALUES (1, 1, 3, 'DSATM – Programming Technology Assessment 2026', 'Official DSATM Controlled Online Assessment (100 sequential questions, 1 attempt).', ?, ?, 'All', ?, 60, ?, ?, 0, 0, 0, 1, 0, 0, 0, 5, 0, 1, 1, 1, 0, 1, 0, 1, 'active')`,
      [instructions, JSON.stringify(snapshot), qRows.length, totalMarks, Number((totalMarks * 0.5).toFixed(2))]
    );
    masterExamId = ins.insertId;
    for (let i = 0; i < qRows.length; i += 1) {
      await mysqlPool.query(
        'INSERT INTO examination_questions (examination_id, question_id, sort_order) VALUES (?, ?, ?)',
        [masterExamId, qRows[i].id, i + 1]
      );
    }
    console.log(`Created Master Exam #${masterExamId} with ${qRows.length} sequential questions.`);
  }

  // Assign Master Exam to all active Institution 1 students
  const [eligible] = await mysqlPool.query('SELECT id FROM users WHERE role_id = 4 AND is_active = 1 AND institution_id = 1');
  let assignedCount = 0;
  for (const s of eligible) {
    const [ex] = await mysqlPool.query('SELECT id FROM examination_assignments WHERE examination_id = ? AND student_id = ? LIMIT 1', [masterExamId, s.id]);
    if (!ex.length) {
      await mysqlPool.query('INSERT INTO examination_assignments (examination_id, student_id, assigned_by) VALUES (?, ?, 1)', [masterExamId, s.id]);
      assignedCount += 1;
    }
    await mysqlPool.query("INSERT IGNORE INTO exam_checkins (examination_id, student_id, exam_stage) VALUES (?, ?, 'waiting')", [masterExamId, s.id]);
  }
  console.log(`Assigned Master Exam #${masterExamId} to ${eligible.length} total eligible students (${assignedCount} newly assigned).`);

  await mysqlPool.end();
}

main().catch((err) => { console.error(err); process.exit(1); });
