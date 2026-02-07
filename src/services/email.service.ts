import nodemailer from 'nodemailer';
import { config } from '../config';

const transporter = nodemailer.createTransport({
  host: config.smtp.host,
  port: config.smtp.port,
  secure: false,
  auth: {
    user: config.smtp.user,
    pass: config.smtp.pass,
  },
});

export const sendOtpEmail = async (email: string, otp: string): Promise<void> => {
  const mailOptions = {
    from: `"ITBAAS Conference" <${config.smtp.user}>`,
    to: email,
    subject: 'Verify Your Email - OTP Code',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1a365d;">Email Verification</h2>
        <p>Your OTP verification code is:</p>
        <div style="background: #f0f4f8; padding: 20px; text-align: center; border-radius: 8px; margin: 20px 0;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #2563eb;">${otp}</span>
        </div>
        <p>This code will expire in 10 minutes.</p>
        <p style="color: #666;">If you didn't request this code, please ignore this email.</p>
      </div>
    `,
  };

  if (config.nodeEnv === 'development') {
    console.log(`[DEV] OTP Email to ${email}: ${otp}`);
    return;
  }

  await transporter.sendMail(mailOptions);
};

export const sendRegistrationConfirmation = async (
  email: string,
  eventTitle: string,
  ticketType: string,
  qrCodeUrl: string
): Promise<void> => {
  const mailOptions = {
    from: `"ITBAAS Conference" <${config.smtp.user}>`,
    to: email,
    subject: `Registration Confirmed - ${eventTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1a365d;">Registration Confirmed!</h2>
        <p>Thank you for registering for <strong>${eventTitle}</strong>.</p>
        <p>Ticket Type: <strong>${ticketType}</strong></p>
        <div style="text-align: center; margin: 20px 0;">
          <img src="${qrCodeUrl}" alt="QR Code" style="max-width: 200px;" />
        </div>
        <p>Please present this QR code at the event for check-in.</p>
      </div>
    `,
  };

  if (config.nodeEnv === 'development') {
    console.log(`[DEV] Registration email to ${email} for ${eventTitle}`);
    return;
  }

  await transporter.sendMail(mailOptions);
};

export const sendCertificateEmail = async (
  email: string,
  eventTitle: string,
  certificateUrl: string
): Promise<void> => {
  const mailOptions = {
    from: `"ITBAAS Conference" <${config.smtp.user}>`,
    to: email,
    subject: `Your Certificate - ${eventTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1a365d;">Congratulations!</h2>
        <p>Thank you for attending <strong>${eventTitle}</strong>.</p>
        <p>Your certificate is ready for download:</p>
        <div style="text-align: center; margin: 20px 0;">
          <a href="${certificateUrl}" 
             style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">
            Download Certificate
          </a>
        </div>
      </div>
    `,
  };

  if (config.nodeEnv === 'development') {
    console.log(`[DEV] Certificate email to ${email} for ${eventTitle}`);
    return;
  }

  await transporter.sendMail(mailOptions);
};
