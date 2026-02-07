import { Router } from 'express';
import {
  registerForEvent,
  getMyRegistrations,
  processPayment,
  getEventRegistrations,
  cancelRegistration,
} from '../controllers/registration.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

// User routes
router.post('/', authenticate, registerForEvent);
router.get('/my-registrations', authenticate, getMyRegistrations);
router.post('/payment', authenticate, processPayment);
router.delete('/:id', authenticate, cancelRegistration);

// Organizer routes
router.get('/event/:eventId', authenticate, authorize('ORGANIZER', 'ADMIN'), getEventRegistrations);

export default router;
