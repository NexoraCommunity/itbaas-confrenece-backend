import { Request, Response } from 'express';
import prisma from '../lib/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import { generateQrCode, generateUniqueCode } from '../services/qr.service';
import { sendRegistrationConfirmation } from '../services/email.service';
import { sendRegistrationMessage } from '../services/whatsapp.service';

// Register for Ticket
export const registerForEvent = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { ticketTypeId } = req.body;
    const userId = req.user!.id;

    // Get ticket type with event info
    const ticketType = await prisma.ticketType.findUnique({
      where: { id: ticketTypeId },
      include: { event: true },
    });

    if (!ticketType) {
      res.status(404).json({ success: false, message: 'Ticket type not found' });
      return;
    }

    // Check quota
    if (ticketType.sold >= ticketType.quota) {
      res.status(400).json({ success: false, message: 'Tickets sold out' });
      return;
    }

    // Check if already registered
    const existingReg = await prisma.registration.findFirst({
      where: {
        userId,
        ticketTypeId,
        status: { in: ['PENDING', 'PAID'] },
      },
    });

    if (existingReg) {
      res.status(400).json({ success: false, message: 'Already registered for this ticket' });
      return;
    }

    // Generate unique QR code
    const qrCodeData = generateUniqueCode();
    
    // Create registration
    const registration = await prisma.registration.create({
      data: {
        userId,
        ticketTypeId,
        qrCode: qrCodeData,
        status: ticketType.type === 'FREE' ? 'PAID' : 'PENDING',
        paidAt: ticketType.type === 'FREE' ? new Date() : null,
      },
      include: {
        ticketType: { include: { event: true } },
        user: { select: { email: true, name: true } },
      },
    });

    // Update sold count
    await prisma.ticketType.update({
      where: { id: ticketTypeId },
      data: { sold: { increment: 1 } },
    });

    // Generate QR code image
    const qrCodeImage = await generateQrCode(qrCodeData);

    // Send confirmation email for free tickets
    if (ticketType.type === 'FREE') {
      await sendRegistrationConfirmation(
        registration.user.email,
        registration.ticketType.event.title,
        registration.ticketType.name,
        qrCodeImage
      );
    }

    res.status(201).json({
      success: true,
      message: ticketType.type === 'FREE' 
        ? 'Registration successful!' 
        : 'Registration created. Please complete payment.',
      data: {
        ...registration,
        qrCodeImage,
      },
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ success: false, message: 'Registration failed' });
  }
};

// Get My Registrations
export const getMyRegistrations = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const registrations = await prisma.registration.findMany({
      where: { userId: req.user!.id },
      include: {
        ticketType: {
          include: {
            event: {
              select: {
                id: true,
                title: true,
                slug: true,
                startDate: true,
                endDate: true,
                venue: true,
                bannerImage: true,
              },
            },
          },
        },
        certificate: true,
        attendances: { include: { session: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const registrationsWithQr = await Promise.all(
      registrations.map(async (reg: typeof registrations[number]) => ({
        ...reg,
        qrCodeImage: reg.qrCode ? await generateQrCode(reg.qrCode) : null,
      }))
    );

    res.json({ success: true, data: registrationsWithQr });
  } catch (error) {
    console.error('Get registrations error:', error);
    res.status(500).json({ success: false, message: 'Failed to get registrations' });
  }
};

// Process Payment (Mock)
export const processPayment = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { registrationId, paymentMethod, paymentProof } = req.body;

    const registration = await prisma.registration.findUnique({
      where: { id: registrationId },
      include: {
        ticketType: { include: { event: true } },
        user: { select: { email: true } },
      },
    });

    if (!registration) {
      res.status(404).json({ success: false, message: 'Registration not found' });
      return;
    }

    if (registration.userId !== req.user!.id) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    if (registration.status === 'PAID') {
      res.status(400).json({ success: false, message: 'Already paid' });
      return;
    }

    // Update registration (in production, verify payment here)
    const updated = await prisma.registration.update({
      where: { id: registrationId },
      data: {
        status: 'PAID',
        paymentMethod,
        paymentProof,
        paidAt: new Date(),
      },
    });

    // Generate QR and send email
    const qrCodeImage = await generateQrCode(registration.qrCode!);
    
    // Send Email
    await sendRegistrationConfirmation(
      registration.user.email,
      registration.ticketType.event.title,
      registration.ticketType.name,
      qrCodeImage
    );

    // Send WhatsApp (Mock)
    // Assuming user phone is available in registration.user (need to check include)
    // Line 147 only selects email. Need to select phone and name too.
    const userWithPhone = await prisma.user.findUnique({
        where: { id: registration.userId },
        select: { name: true, phone: true }
    });

    if (userWithPhone) {
        await sendRegistrationMessage(
            userWithPhone.phone,
            userWithPhone.name,
            registration.ticketType.event.title,
            registration.ticketType.name,
            qrCodeImage
        );
    }

    res.json({ success: true, message: 'Payment processed', data: updated });
  } catch (error) {
    console.error('Payment error:', error);
    res.status(500).json({ success: false, message: 'Payment processing failed' });
  }
};

// Get Event Registrations (Organizer)
export const getEventRegistrations = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { eventId } = req.params;
    const eventIdStr = Array.isArray(eventId) ? eventId[0] : eventId;

    const event = await prisma.event.findUnique({
      where: { id: eventIdStr },
    });

    if (!event) {
      res.status(404).json({ success: false, message: 'Event not found' });
      return;
    }

    if (event.organizerId !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    const registrations = await prisma.registration.findMany({
      where: {
        ticketType: { eventId: eventIdStr },
      },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        ticketType: { select: { name: true, type: true, price: true } },
        attendances: { include: { session: { select: { id: true, title: true } } } },
        certificate: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: registrations });
  } catch (error) {
    console.error('Get event registrations error:', error);
    res.status(500).json({ success: false, message: 'Failed to get registrations' });
  }
};

// Cancel Registration
export const cancelRegistration = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const idStr = Array.isArray(id) ? id[0] : id;

    const registration = await prisma.registration.findUnique({
      where: { id: idStr },
    });

    if (!registration) {
      res.status(404).json({ success: false, message: 'Registration not found' });
      return;
    }

    if (registration.userId !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    // Update status and decrement sold count
    await prisma.registration.update({
      where: { id: idStr },
      data: { status: 'CANCELLED' },
    });
    await prisma.ticketType.update({
      where: { id: registration.ticketTypeId },
      data: { sold: { decrement: 1 } },
    });

    res.json({ success: true, message: 'Registration cancelled' });
  } catch (error) {
    console.error('Cancel registration error:', error);
    res.status(500).json({ success: false, message: 'Failed to cancel registration' });
  }
};
