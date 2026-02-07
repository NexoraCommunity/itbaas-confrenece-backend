import { Router } from 'express';
import {
  createEvent,
  getAllEvents,
  getEventBySlug,
  updateEvent,
  deleteEvent,
  togglePublish,
  createSession,
  getEventSessions,
  createStage,
  createTicketType,
  updateTicketType,
  getEventTicketTypes,
  deleteTicketType,

  getMyEvents,
  getEventById,
} from '../controllers/event.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

// Public routes
router.get('/', getAllEvents);
router.get('/slug/:slug', getEventBySlug);
router.get('/:eventId/sessions', getEventSessions);
router.get('/:eventId/ticket-types', getEventTicketTypes);

// Protected routes (Organizer/Admin)
router.post('/', authenticate, authorize('ORGANIZER', 'ADMIN'), createEvent);
router.get('/my-events', authenticate, authorize('ORGANIZER', 'ADMIN'), getMyEvents);
router.get('/:id', authenticate, authorize('ORGANIZER', 'ADMIN'), getEventById);
router.put('/:id', authenticate, authorize('ORGANIZER', 'ADMIN'), updateEvent);
router.delete('/:id', authenticate, authorize('ORGANIZER', 'ADMIN'), deleteEvent);
router.patch('/:id/publish', authenticate, authorize('ORGANIZER', 'ADMIN'), togglePublish);

// Stages & Sessions
router.post('/stages', authenticate, authorize('ORGANIZER', 'ADMIN'), createStage);
router.post('/sessions', authenticate, authorize('ORGANIZER', 'ADMIN'), createSession);

// Ticket Types
router.post('/ticket-types', authenticate, authorize('ORGANIZER', 'ADMIN'), createTicketType);
router.put('/ticket-types/:id', authenticate, authorize('ORGANIZER', 'ADMIN'), updateTicketType);
router.delete('/ticket-types/:id', authenticate, authorize('ORGANIZER', 'ADMIN'), deleteTicketType);

export default router;
