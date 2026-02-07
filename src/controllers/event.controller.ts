import { Request, Response } from 'express';
import prisma from '../lib/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';

// Create Event (Organizer/Admin)
export const createEvent = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const {
      title,
      slug,
      description,
      shortDesc,
      bannerImage,
      venue,
      address,
      startDate,
      endDate,
      landingConfig,
    } = req.body;

    // Generate slug if not provided
    let eventSlug = slug;
    if (!eventSlug) {
      eventSlug = title.toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');
      // Append random string to ensure uniqueness if needed, or handle collision
      const random = Math.floor(Math.random() * 1000);
      eventSlug = `${eventSlug}-${random}`;
    }

    // Check slug uniqueness
    const existingEvent = await prisma.event.findUnique({ where: { slug: eventSlug } });
    if (existingEvent) {
      res.status(400).json({ success: false, message: 'Slug already exists (try a different title)' });
      return;
    }

    const event = await prisma.event.create({
      data: {
        title,
        slug: eventSlug,
        description,
        shortDesc,
        bannerImage,
        venue,
        address,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        landingConfig,
        organizerId: req.user!.id,
      },
    });

    res.status(201).json({ success: true, data: event });
  } catch (error) {
    console.error('Create event error:', error);
    res.status(500).json({ success: false, message: 'Failed to create event' });
  }
};

// Get All Events
export const getAllEvents = async (req: Request, res: Response): Promise<void> => {
  try {
    const { published } = req.query;

    const events = await prisma.event.findMany({
      where: published === 'true' ? { isPublished: true } : undefined,
      include: {
        organizer: { select: { id: true, name: true, email: true } },
        ticketTypes: true,
        _count: { select: { sessions: true } },
      },
      orderBy: { startDate: 'asc' },
    });

    res.json({ success: true, data: events });
  } catch (error) {
    console.error('Get events error:', error);
    res.status(500).json({ success: false, message: 'Failed to get events' });
  }
};

// Get Event by Slug (Public)
export const getEventBySlug = async (req: Request, res: Response): Promise<void> => {
  try {
    const { slug } = req.params;
    const slugStr = Array.isArray(slug) ? slug[0] : slug;

    const event = await prisma.event.findUnique({
      where: { slug: slugStr },
      include: {
        organizer: { select: { id: true, name: true } },
        ticketTypes: {
          select: {
            id: true,
            name: true,
            description: true,
            price: true,
            quota: true,
            sold: true,
            type: true,
          },
        },
        sessions: {
          include: { stage: true },
          orderBy: { startTime: 'asc' },
        },
        stages: true,
      },
    });

    if (!event) {
      res.status(404).json({ success: false, message: 'Event not found' });
      return;
    }

    res.json({ success: true, data: event });
  } catch (error) {
    console.error('Get event error:', error);
    res.status(500).json({ success: false, message: 'Failed to get event' });
  }
};

// Update Event
export const updateEvent = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const idStr = Array.isArray(id) ? id[0] : id;
    const updateData = req.body;

    const event = await prisma.event.findUnique({ where: { id: idStr } });
    if (!event) {
      res.status(404).json({ success: false, message: 'Event not found' });
      return;
    }

    // Check ownership or admin
    if (event.organizerId !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    const updated = await prisma.event.update({
      where: { id: idStr },
      data: {
        ...updateData,
        startDate: updateData.startDate ? new Date(updateData.startDate) : undefined,
        endDate: updateData.endDate ? new Date(updateData.endDate) : undefined,
      },
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    console.error('Update event error:', error);
    res.status(500).json({ success: false, message: 'Failed to update event' });
  }
};


// Get Event by ID (Organizer/Admin)
export const getEventById = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const idStr = Array.isArray(id) ? id[0] : id;

    const event = await prisma.event.findUnique({
      where: { id: idStr },
      include: {
        organizer: { select: { id: true, name: true, email: true } },
        ticketTypes: true,
        stages: true,
        sessions: { include: { stage: true } },
        _count: { select: { sessions: true } },
      },
    });

    if (!event) {
      res.status(404).json({ success: false, message: 'Event not found' });
      return;
    }

    // Check ownership or admin
    if (event.organizerId !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    res.json({ success: true, data: event });
  } catch (error) {
    console.error('Get event by ID error:', error);
    res.status(500).json({ success: false, message: 'Failed to get event' });
  }
};

// Delete Event
export const deleteEvent = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const idStr = Array.isArray(id) ? id[0] : id;

    const event = await prisma.event.findUnique({ where: { id: idStr } });
    if (!event) {
      res.status(404).json({ success: false, message: 'Event not found' });
      return;
    }

    if (event.organizerId !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    await prisma.event.delete({ where: { id: idStr } });

    res.json({ success: true, message: 'Event deleted' });
  } catch (error) {
    console.error('Delete event error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete event' });
  }
};

// Publish/Unpublish Event
export const togglePublish = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const idStr = Array.isArray(id) ? id[0] : id;

    const event = await prisma.event.findUnique({ where: { id: idStr } });
    if (!event) {
      res.status(404).json({ success: false, message: 'Event not found' });
      return;
    }

    if (event.organizerId !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    const updated = await prisma.event.update({
      where: { id: idStr },
      data: { isPublished: !event.isPublished },
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    console.error('Toggle publish error:', error);
    res.status(500).json({ success: false, message: 'Failed to toggle publish' });
  }
};

// ==================== SESSIONS ====================
export const createSession = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { eventId, title, description, speaker, speakerBio, startTime, endTime, stageId } = req.body;

    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) {
      res.status(404).json({ success: false, message: 'Event not found' });
      return;
    }

    if (event.organizerId !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    const session = await prisma.session.create({
      data: {
        eventId,
        title,
        description,
        speaker,
        speakerBio,
        startTime: new Date(startTime),
        endTime: new Date(endTime),
        stageId,
      },
    });

    res.status(201).json({ success: true, data: session });
  } catch (error) {
    console.error('Create session error:', error);
    res.status(500).json({ success: false, message: 'Failed to create session' });
  }
};

export const getEventSessions = async (req: Request, res: Response): Promise<void> => {
  try {
    const { eventId } = req.params;
    const eventIdStr = Array.isArray(eventId) ? eventId[0] : eventId;

    const sessions = await prisma.session.findMany({
      where: { eventId: eventIdStr },
      include: { stage: true },
      orderBy: { startTime: 'asc' },
    });

    res.json({ success: true, data: sessions });
  } catch (error) {
    console.error('Get sessions error:', error);
    res.status(500).json({ success: false, message: 'Failed to get sessions' });
  }
};

// ==================== STAGES ====================
export const createStage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { eventId, name } = req.body;

    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) {
      res.status(404).json({ success: false, message: 'Event not found' });
      return;
    }

    if (event.organizerId !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    const stage = await prisma.stage.create({
      data: { eventId, name },
    });

    res.status(201).json({ success: true, data: stage });
  } catch (error) {
    console.error('Create stage error:', error);
    res.status(500).json({ success: false, message: 'Failed to create stage' });
  }
};

// ==================== TICKET TYPES ====================
export const createTicketType = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { eventId, name, description, price, quota, type } = req.body;

    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) {
      res.status(404).json({ success: false, message: 'Event not found' });
      return;
    }

    if (event.organizerId !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    const ticketType = await prisma.ticketType.create({
      data: {
        eventId,
        name,
        description,
        price: price || 0,
        quota,
        type: type || 'FREE',
      },
    });

    res.status(201).json({ success: true, data: ticketType });
  } catch (error) {
    console.error('Create ticket type error:', error);
    res.status(500).json({ success: false, message: 'Failed to create ticket type' });
  }
};

export const getEventTicketTypes = async (req: Request, res: Response): Promise<void> => {
  try {
    const { eventId } = req.params;
    const eventIdStr = Array.isArray(eventId) ? eventId[0] : eventId;

    const ticketTypes = await prisma.ticketType.findMany({
      where: { eventId: eventIdStr },
    });

    res.json({ success: true, data: ticketTypes });
  } catch (error) {
    console.error('Get ticket types error:', error);
    res.status(500).json({ success: false, message: 'Failed to get ticket types' });
  }
};

export const updateTicketType = async (req: AuthRequest, res: Response): Promise<void> => {

  try {
    const { id } = req.params;
    const { name, description, price, quota, type } = req.body;
    const idStr = Array.isArray(id) ? id[0] : id;

    const ticketType = await prisma.ticketType.findUnique({
      where: { id: idStr },
      include: { event: true },
    });

    if (!ticketType) {
      res.status(404).json({ success: false, message: 'Ticket type not found' });
      return;
    }

    if (ticketType.event.organizerId !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    const updated = await prisma.ticketType.update({
      where: { id: idStr },
      data: {
        name,
        description,
        price: price || undefined,
        quota: quota || undefined,
        type: type || undefined,
      },
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    console.error('Update ticket type error:', error);
    res.status(500).json({ success: false, message: 'Failed to update ticket type' });
  }
};

export const deleteTicketType = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const idStr = Array.isArray(id) ? id[0] : id;

    const ticketType = await prisma.ticketType.findUnique({
      where: { id: idStr },
      include: { event: true },
    });

    if (!ticketType) {
      res.status(404).json({ success: false, message: 'Ticket type not found' });
      return;
    }

    if (ticketType.event.organizerId !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    await prisma.ticketType.delete({ where: { id: idStr } });
    res.json({ success: true, message: 'Ticket type deleted' });
  } catch (error) {
    console.error('Delete ticket type error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete ticket type' });
  }
};

// Get My Events (Organizer)
export const getMyEvents = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const events = await prisma.event.findMany({
      where: { organizerId: req.user!.id },
      include: {
        ticketTypes: true,
        _count: { select: { sessions: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: events });
  } catch (error) {
    console.error('Get my events error:', error);
    res.status(500).json({ success: false, message: 'Failed to get events' });
  }
};
