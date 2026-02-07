import { Request, Response } from 'express';
import prisma from '../lib/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import { generateUniqueCode, generateQrCode } from '../services/qr.service';
import { sendCertificateEmail } from '../services/email.service';

// Check-in by QR Code
export const checkIn = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { qrCode, sessionId } = req.body;

    // Find registration by QR
    const registration = await prisma.registration.findUnique({
      where: { qrCode },
      include: {
        user: { select: { id: true, name: true, email: true } },
        ticketType: { include: { event: true } },
      },
    });

    if (!registration) {
      res.status(404).json({ success: false, message: 'Invalid QR code' });
      return;
    }

    if (registration.status !== 'PAID') {
      res.status(400).json({ success: false, message: 'Registration not paid' });
      return;
    }

    // Check if event matches session
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
    });

    if (!session || session.eventId !== registration.ticketType.eventId) {
      res.status(400).json({ success: false, message: 'Session does not match event' });
      return;
    }

    // Check if already checked in for this session
    const existingAttendance = await prisma.attendance.findUnique({
      where: {
        registrationId_sessionId: {
          registrationId: registration.id,
          sessionId,
        },
      },
    });

    if (existingAttendance) {
      res.status(400).json({
        success: false,
        message: 'Already checked in for this session',
        data: { user: registration.user, attendance: existingAttendance },
      });
      return;
    }

    // Create attendance record
    const attendance = await prisma.attendance.create({
      data: {
        registrationId: registration.id,
        sessionId,
      },
    });

    res.json({
      success: true,
      message: 'Check-in successful',
      data: {
        user: registration.user,
        session: session.title,
        checkInTime: attendance.checkInTime,
      },
    });
  } catch (error) {
    console.error('Check-in error:', error);
    res.status(500).json({ success: false, message: 'Check-in failed' });
  }
};

// Get Session Attendance (Organizer)
export const getSessionAttendance = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { sessionId } = req.params;
    const sessionIdStr = Array.isArray(sessionId) ? sessionId[0] : sessionId;

    const session = await prisma.session.findUnique({
      where: { id: sessionIdStr },
      include: { event: true },
    });

    if (!session) {
      res.status(404).json({ success: false, message: 'Session not found' });
      return;
    }

    if (session.event.organizerId !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    const attendances = await prisma.attendance.findMany({
      where: { sessionId: sessionIdStr },
      include: {
        registration: {
          include: {
            user: { select: { id: true, name: true, email: true } },
            ticketType: { select: { name: true } },
          },
        },
      },
      orderBy: { checkInTime: 'asc' },
    });

    res.json({ success: true, data: attendances });
  } catch (error) {
    console.error('Get attendance error:', error);
    res.status(500).json({ success: false, message: 'Failed to get attendance' });
  }
};

// Issue Certificate
export const issueCertificate = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { registrationId } = req.body;

    const registration = await prisma.registration.findUnique({
      where: { id: registrationId },
      include: {
        user: { select: { id: true, name: true, email: true } },
        ticketType: { include: { event: true } },
        certificate: true,
        attendances: true,
      },
    });

    if (!registration) {
      res.status(404).json({ success: false, message: 'Registration not found' });
      return;
    }

    const event = registration.ticketType.event;
    if (event.organizerId !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    if (registration.certificate) {
      res.status(400).json({
        success: false,
        message: 'Certificate already issued',
        data: registration.certificate,
      });
      return;
    }

    // Generate unique certificate code
    const certCode = `CERT-${generateUniqueCode()}`;

    const certificate = await prisma.certificate.create({
      data: {
        registrationId,
        code: certCode,
        fileUrl: null, // In production, generate PDF here
      },
    });

    // Send certificate email
    await sendCertificateEmail(
      registration.user.email,
      event.title,
      `/certificates/verify/${certCode}` // Placeholder URL
    );

    res.status(201).json({ success: true, data: certificate });
  } catch (error) {
    console.error('Issue certificate error:', error);
    res.status(500).json({ success: false, message: 'Failed to issue certificate' });
  }
};

// Bulk Issue Certificates for Event
export const bulkIssueCertificates = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { eventId, minAttendance = 1 } = req.body;

    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) {
      res.status(404).json({ success: false, message: 'Event not found' });
      return;
    }

    if (event.organizerId !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    // Get all paid registrations without certificates that meet attendance requirement
    const registrations = await prisma.registration.findMany({
      where: {
        ticketType: { eventId },
        status: 'PAID',
        certificate: null,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        ticketType: true,
        attendances: true,
      },
    });

    const eligible = registrations.filter((r: typeof registrations[number]) => r.attendances.length >= minAttendance);

    const certificates = [];
    for (const reg of eligible) {
      const certCode = `CERT-${generateUniqueCode()}`;
      const cert = await prisma.certificate.create({
        data: {
          registrationId: reg.id,
          code: certCode,
        },
      });

      await sendCertificateEmail(
        reg.user.email,
        event.title,
        `/certificates/verify/${certCode}`
      );

      certificates.push(cert);
    }

    res.json({
      success: true,
      message: `Issued ${certificates.length} certificates`,
      data: { issued: certificates.length, total: registrations.length },
    });
  } catch (error) {
    console.error('Bulk issue error:', error);
    res.status(500).json({ success: false, message: 'Failed to issue certificates' });
  }
};

// Verify Certificate (Public)
export const verifyCertificate = async (req: Request, res: Response): Promise<void> => {
  try {
    const { code } = req.params;
    const codeStr = Array.isArray(code) ? code[0] : code;

    const certificate = await prisma.certificate.findUnique({
      where: { code: codeStr },
      include: {
        registration: {
          include: {
            user: { select: { name: true } },
            ticketType: {
              include: {
                event: {
                  select: { title: true, startDate: true, endDate: true, venue: true },
                },
              },
            },
          },
        },
      },
    });

    if (!certificate) {
      res.status(404).json({ success: false, message: 'Certificate not found' });
      return;
    }

    res.json({
      success: true,
      data: {
        code: certificate.code,
        issuedAt: certificate.issuedAt,
        participantName: certificate.registration.user.name,
        event: certificate.registration.ticketType.event,
      },
    });
  } catch (error) {
    console.error('Verify certificate error:', error);
    res.status(500).json({ success: false, message: 'Verification failed' });
  }
};

// Get User's Certificates
export const getMyCertificates = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const certificates = await prisma.certificate.findMany({
      where: {
        registration: { userId: req.user!.id },
      },
      include: {
        registration: {
          include: {
            ticketType: {
              include: {
                event: { select: { title: true, startDate: true, slug: true, bannerImage: true } },
              },
            },
          },
        },
      },
      orderBy: { issuedAt: 'desc' },
    });

    res.json({ success: true, data: certificates });
  } catch (error) {
    console.error('Get certificates error:', error);
    res.status(500).json({ success: false, message: 'Failed to get certificates' });
  }
};
