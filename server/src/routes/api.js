import express from 'express';
import { login, refresh, logout, changePassword, getMe } from '../controllers/authController.js';
import { getDashboard } from '../controllers/dashboardController.js';
import { getTeachers, createTeacher, updateTeacher, deleteTeacher, importTeachers } from '../controllers/teacherController.js';
import { getPeriods, createPeriod, updatePeriod } from '../controllers/periodController.js';
import { getInstruments, createInstrument, updateInstrument, updateInstrumentStatus, deleteInstrument } from '../controllers/instrumentController.js';
import { getAssessments, getAssessmentDetail, upsertAssessment, finalizeAssessment, reopenAssessment, getReportDocx, getReportExcel, getRecapExcel } from '../controllers/assessmentController.js';
import { getSettings, updateSettings } from '../controllers/settingController.js';
import { getUsers, createUser, updateUser, deleteUser } from '../controllers/userController.js';

import { authenticateToken, requireAdmin, requirePrincipal, requireAdminOrPrincipal } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { loginSchema, passwordChangeSchema } from '../validators/auth.js';
import { teacherSchema } from '../validators/teacher.js';
import { periodSchema } from '../validators/period.js';
import { instrumentSchema, instrumentStatusSchema } from '../validators/instrument.js';
import { assessmentSaveSchema, reopenAssessmentSchema } from '../validators/assessment.js';
import { settingSchema } from '../validators/setting.js';
import { userSchema } from '../validators/user.js';

const router = express.Router();

// Auth routes
router.post('/auth/login', validate(loginSchema), login);
router.post('/auth/refresh', refresh);
router.post('/auth/logout', authenticateToken, logout);
router.get('/auth/me', authenticateToken, getMe);
router.patch('/auth/password', authenticateToken, validate(passwordChangeSchema), changePassword);

// Dashboard
router.get('/dashboard', authenticateToken, getDashboard);

// Teachers (Admin)
router.get('/teachers', authenticateToken, getTeachers);
router.post('/teachers', authenticateToken, requireAdmin, validate(teacherSchema), createTeacher);
router.post('/teachers/import', authenticateToken, requireAdmin, importTeachers);
router.put('/teachers/:id', authenticateToken, requireAdmin, validate(teacherSchema), updateTeacher);
router.delete('/teachers/:id', authenticateToken, requireAdmin, deleteTeacher);

// Periods (Admin)
router.get('/periods', authenticateToken, getPeriods);
router.post('/periods', authenticateToken, requireAdmin, validate(periodSchema), createPeriod);
router.put('/periods/:id', authenticateToken, requireAdmin, validate(periodSchema), updatePeriod);

// Instruments (Admin)
router.get('/instruments', authenticateToken, getInstruments);
router.post('/instruments', authenticateToken, requireAdmin, validate(instrumentSchema), createInstrument);
router.put('/instruments/:id', authenticateToken, requireAdmin, validate(instrumentSchema), updateInstrument);
router.patch('/instruments/:id/status', authenticateToken, requireAdmin, validate(instrumentStatusSchema), updateInstrumentStatus);
router.delete('/instruments/:id', authenticateToken, requireAdmin, deleteInstrument);

// Assessments (Principal / AdminOrPrincipal)
router.get('/assessments', authenticateToken, getAssessments);
router.get('/assessments/:id', authenticateToken, requirePrincipal, getAssessmentDetail);
router.put('/assessments/:periodId/:teacherId', authenticateToken, requirePrincipal, validate(assessmentSaveSchema), upsertAssessment);
router.post('/assessments/:id/finalize', authenticateToken, requirePrincipal, finalizeAssessment);
router.post('/assessments/:id/reopen', authenticateToken, requirePrincipal, validate(reopenAssessmentSchema), reopenAssessment);
router.get('/assessments/:id/report', authenticateToken, requirePrincipal, getReportDocx);
router.get('/assessments/:id/report-excel', authenticateToken, requirePrincipal, getReportExcel);
router.get('/periods/:periodId/recap-excel', authenticateToken, requireAdminOrPrincipal, getRecapExcel);

// Settings (Admin)
router.get('/settings', authenticateToken, requireAdmin, getSettings);
router.put('/settings', authenticateToken, requireAdmin, validate(settingSchema), updateSettings);

// Users (Admin)
router.get('/users', authenticateToken, requireAdmin, getUsers);
router.post('/users', authenticateToken, requireAdmin, validate(userSchema), createUser);
router.put('/users/:id', authenticateToken, requireAdmin, validate(userSchema), updateUser);
router.delete('/users/:id', authenticateToken, requireAdmin, deleteUser);

export default router;
