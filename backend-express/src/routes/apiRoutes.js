const express = require('express');
const rateLimit = require('express-rate-limit');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const authCtrl = require('../controllers/authController');
const adminCtrl = require('../controllers/adminController');
const qCtrl = require('../controllers/questionController');
const examCtrl = require('../controllers/examController');
const attemptCtrl = require('../controllers/attemptController');
const analyticsCtrl = require('../controllers/analyticsController');
const cnCtrl = require('../controllers/certificateNotificationController');
const excelCtrl = require('../controllers/excelImportController');
const publicCtrl = require('../controllers/publicController');
const controlledCtrl = require('../controllers/controlledExamController');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication requests, please try again later.' },
});

// Auth & Profile
router.post('/auth/register', authLimiter, authCtrl.register);
router.post('/auth/login', authLimiter, authCtrl.login);
router.post('/auth/forgot-password', authLimiter, authCtrl.forgotPassword);
router.post('/auth/reset-password', authLimiter, authCtrl.resetPassword);
router.get('/auth/me', authenticate, authCtrl.me);
router.put('/auth/profile', authenticate, authCtrl.updateProfile);

// Public Certificate Verification & Portal Overview
router.get('/public/portal-overview', publicCtrl.getPortalOverview);
router.get('/certificates/verify/:verificationId', cnCtrl.verifyCertificate);

// Categories & Topics
router.get('/categories', authenticate, qCtrl.listCategories);
router.get('/topics', authenticate, qCtrl.listTopics);
router.get('/categories/:id/topics', authenticate, qCtrl.listTopics);
router.post('/categories/:id/topics', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), qCtrl.createTopic);

// Institutions, Departments, Batches, Users
router.get('/institutions', authenticate, authorizeRoles('super_admin', 'institution_admin'), adminCtrl.listInstitutions);
router.post('/institutions', authenticate, authorizeRoles('super_admin'), adminCtrl.createInstitution);
router.put('/institutions/:id', authenticate, authorizeRoles('super_admin', 'institution_admin'), adminCtrl.updateInstitution);

router.get('/departments', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), adminCtrl.listDepartments);
router.post('/departments', authenticate, authorizeRoles('super_admin', 'institution_admin'), adminCtrl.createDepartment);

router.get('/batches', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), adminCtrl.listBatches);
router.post('/batches', authenticate, authorizeRoles('super_admin', 'institution_admin'), adminCtrl.createBatch);

router.get('/users', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), adminCtrl.listUsers);
router.post('/users', authenticate, authorizeRoles('super_admin', 'institution_admin'), adminCtrl.createUser);
router.patch('/users/:id/toggle-status', authenticate, authorizeRoles('super_admin', 'institution_admin'), adminCtrl.toggleUserStatus);
router.post('/mentors/assign', authenticate, authorizeRoles('super_admin', 'institution_admin'), adminCtrl.assignMentor);
router.post('/students/import', authenticate, authorizeRoles('super_admin', 'institution_admin'), adminCtrl.importStudentsViaPhp);

router.get('/audit-logs', authenticate, authorizeRoles('super_admin'), adminCtrl.getAuditLogs);
router.get('/settings', authenticate, authorizeRoles('super_admin'), adminCtrl.getSettings);
router.put('/settings', authenticate, authorizeRoles('super_admin'), adminCtrl.updateSettings);

// Question Bank
router.get('/questions', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), qCtrl.listQuestions);
router.post('/questions', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), qCtrl.createQuestion);
router.put('/questions/:id', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), qCtrl.updateQuestion);
router.post('/questions/:id/duplicate', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), qCtrl.duplicateQuestion);
router.delete('/questions/:id', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), qCtrl.deleteQuestion);
router.post('/questions/import', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), qCtrl.importQuestionsViaPhp);
router.get('/questions/export', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), qCtrl.exportQuestionsViaPhp);

// Excel Workbook Import & Review Queue
router.post('/excel-import/preview', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), excelCtrl.upload.single('file'), excelCtrl.previewExcelImport);
router.post('/excel-import/approve', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), excelCtrl.upload.single('file'), excelCtrl.approveExcelImport);
router.get('/excel-import/batches', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), excelCtrl.listImportBatches);
router.get('/questions/review-queue', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), excelCtrl.listReviewQueue);
router.patch('/questions/:id/review', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), excelCtrl.resolveReviewQuestion);

// Examinations & Templates
router.get('/templates', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), examCtrl.listTemplates);
router.get('/exams', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), examCtrl.listExams);
router.post('/exams', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), examCtrl.createExam);
router.put('/exams/:id', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), examCtrl.updateExamStatus);
router.post('/exams/:id/assign', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), examCtrl.assignExam);
router.get('/exams/:id/attempts', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), examCtrl.getExamAttempts);

// Student Live Examination Engine
router.get('/student/exams', authenticate, authorizeRoles('student'), attemptCtrl.listStudentExams);
router.get('/student/history', authenticate, authorizeRoles('student'), attemptCtrl.listStudentHistory);
router.post('/attempts/start', authenticate, authorizeRoles('student'), attemptCtrl.startOrResumeAttempt);
router.get('/attempts/:attemptId', authenticate, attemptCtrl.getAttemptSession);
router.put('/attempts/:attemptId/answer', authenticate, authorizeRoles('student'), attemptCtrl.saveAnswer);
router.post('/attempts/:attemptId/submit', authenticate, authorizeRoles('student'), attemptCtrl.submitAttempt);
router.post('/attempts/:attemptId/activity', authenticate, authorizeRoles('student'), attemptCtrl.logExamActivity);

// Analytics & Reporting (PostgreSQL + PHP)
router.get('/analytics/overview', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), analyticsCtrl.getDashboardOverview);
router.get('/analytics/student', authenticate, analyticsCtrl.getStudentAnalytics);
router.get('/analytics/leaderboard', authenticate, analyticsCtrl.getLeaderboard);
router.get('/analytics/batches-departments', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), analyticsCtrl.getBatchAndDepartmentAnalytics);
router.get('/analytics/institutional', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), analyticsCtrl.getInstitutionalDashboard);
router.get('/analytics/student-report/:studentId', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), analyticsCtrl.getStudentDetailedReport);
router.post('/analytics/sync', authenticate, authorizeRoles('super_admin', 'institution_admin'), analyticsCtrl.triggerSync);
router.get('/reports/export', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), analyticsCtrl.exportReportViaPhp);

// Certificates & Notifications
router.get('/certificates/my', authenticate, cnCtrl.listMyCertificates);
router.get('/certificates/:id/download', authenticate, cnCtrl.downloadCertificateViaPhp);
router.get('/notifications', authenticate, cnCtrl.listNotifications);
router.put('/notifications/read-all', authenticate, cnCtrl.markAllNotificationsRead);
router.put('/notifications/:id/read', authenticate, cnCtrl.markNotificationRead);

// DSATM Controlled Online Assessment & Live Control Room
router.post('/controlled/roster/import', authenticate, authorizeRoles('super_admin', 'institution_admin'), excelCtrl.upload.single('file'), controlledCtrl.importStudentRoster);
router.get('/controlled/students', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), controlledCtrl.listRosterStudents);
router.post('/controlled/exams/master', authenticate, authorizeRoles('super_admin', 'institution_admin'), controlledCtrl.createMasterExamination);
router.post('/controlled/exams/:id/assign-all', authenticate, authorizeRoles('super_admin', 'institution_admin'), controlledCtrl.assignExamToAllStudents);
router.delete('/controlled/exams/:id/assignments/:studentId', authenticate, authorizeRoles('super_admin', 'institution_admin'), controlledCtrl.removeStudentAssignment);
router.get('/controlled/control-room/:examId', authenticate, authorizeRoles('super_admin', 'institution_admin', 'mentor'), controlledCtrl.getLiveControlRoom);

router.post('/controlled/checkin/verify', authenticate, authorizeRoles('student'), controlledCtrl.verifyStudentCheckin);
router.post('/controlled/checkin/accept-instructions', authenticate, authorizeRoles('student'), controlledCtrl.acceptExamInstructions);
router.post('/controlled/checkin/environment', authenticate, authorizeRoles('student'), controlledCtrl.saveEnvironmentChecks);
router.post('/controlled/violations', authenticate, authorizeRoles('student'), controlledCtrl.recordExamViolation);

module.exports = router;
