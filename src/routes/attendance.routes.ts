import { Router } from 'express';
import {
  checkIn,
  getSessionAttendance,
  issueCertificate,
  bulkIssueCertificates,
  verifyCertificate,
  getMyCertificates,
} from '../controllers/attendance.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

// Check-in (Organizer)
router.post('/check-in', authenticate, authorize('ORGANIZER', 'ADMIN'), checkIn);

// Attendance (Organizer)
router.get('/session/:sessionId', authenticate, authorize('ORGANIZER', 'ADMIN'), getSessionAttendance);

// Certificates
router.post('/certificates/issue', authenticate, authorize('ORGANIZER', 'ADMIN'), issueCertificate);
router.post('/certificates/bulk-issue', authenticate, authorize('ORGANIZER', 'ADMIN'), bulkIssueCertificates);
router.get('/certificates/verify/:code', verifyCertificate);
router.get('/certificates/my', authenticate, getMyCertificates);

export default router;
