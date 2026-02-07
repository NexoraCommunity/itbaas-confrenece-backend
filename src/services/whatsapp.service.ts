import { config } from '../config';

// Mock WhatsApp Service
// In a real implementation, you would use a library like 'baileys' or an API like Twilio/Meta Cloud API
// For now, we simulate sending messages by logging to the console.

export const sendRegistrationMessage = async (
  phone: string | null | undefined,
  name: string,
  eventTitle: string,
  ticketType: string,
  qrCodeUrl: string // In real WA, you'd send the image buffer or upload it first
): Promise<void> => {
  if (!phone) {
    console.log('[WhatsApp] No phone number provided for user:', name);
    return;
  }

  const message = `
Hello *${name}*,

Your registration for *${eventTitle}* is confirmed! ✅

Ticket: ${ticketType}

Please save the attached QR code and present it at the entrance.

See you there! 🚀
  `.trim();

  // Simulate sending
  console.log('--- [WHATSAPP MOCK SEND] ---');
  console.log(`To: ${phone}`);
  console.log(`Message: \n${message}`);
  // In a real implementation, we would send the image here.
  // As a mock, we just log that an image would be sent.
  console.log(`[Image Attachment]: QR Code (${qrCodeUrl.substring(0, 30)}...)`); 
  console.log('----------------------------');

  // Simulate delay
  await new Promise((resolve) => setTimeout(resolve, 500));
};

export const sendReminderMessage = async (
    phone: string,
    name: string,
    eventTitle: string,
    startDate: Date
): Promise<void> => {
    const message = `
Hi ${name}, just a reminder that *${eventTitle}* starts on ${startDate.toLocaleDateString()}! 
Don't forget your ticket.
    `.trim();
    
    console.log(`[WhatsApp Mock] Sending reminder to ${phone}: ${message}`);
};
