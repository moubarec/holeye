import qrcode from 'qrcode-generator';

/**
 * Renders an otpauth:// URI as a QR code image (GIF data URL), entirely in the browser:
 * the TOTP secret never leaves the page. Returns null for anything that is not an otpauth URI.
 */
export function otpauthQrDataUrl(uri: string | null | undefined, cellSize = 6): string | null {
  const value = (uri ?? '').trim();
  if (!value.startsWith('otpauth://')) return null;
  try {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    return qr.createDataURL(cellSize, 12);
  } catch {
    return null;
  }
}
