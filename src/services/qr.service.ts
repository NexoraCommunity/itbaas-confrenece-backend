import QRCode from 'qrcode';
import { v4 as uuidv4 } from 'uuid';

export const generateQrCode = async (data: string): Promise<string> => {
  try {
    const qrCodeDataUrl = await QRCode.toDataURL(data, {
      width: 300,
      margin: 2,
      color: {
        dark: '#1a365d',
        light: '#ffffff',
      },
    });
    return qrCodeDataUrl;
  } catch (error) {
    console.error('QR Code generation error:', error);
    throw new Error('Failed to generate QR code');
  }
};

export const generateUniqueCode = (): string => {
  const timestamp = Date.now().toString(36);
  const randomPart = uuidv4().split('-')[0];
  return `${timestamp}-${randomPart}`.toUpperCase();
};

export const generateOtp = (): string => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};
