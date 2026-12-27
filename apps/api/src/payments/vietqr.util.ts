import { createHmac, timingSafeEqual } from 'node:crypto';

export interface VietQrParams {
  bankCode: string;
  accountNo: string;
  accountName: string;
  amountVnd: number;
  paymentRef: string;
}

/**
 * Generates VietQR Quicklink SVG-first URL (compliant with 2026–2027 rules).
 * Never calls deprecated POST v2/generate API.
 */
export function buildVietQrQuicklinkSvgUrl(params: VietQrParams): string {
  const bank = encodeURIComponent(params.bankCode.trim().toUpperCase());
  const account = encodeURIComponent(params.accountNo.trim());
  const query = new URLSearchParams({
    amount: String(Math.max(0, Math.round(params.amountVnd))),
    addInfo: params.paymentRef.trim(),
    accountName: params.accountName.trim(),
  });
  return `https://img.vietqr.io/image/${bank}-${account}-compact2.svg?${query.toString()}`;
}

/**
 * Extracts our normalized paymentRef (e.g. UB202612001) from SePay webhook payload.
 */
export function extractPaymentRefFromSePay(
  code: string | null | undefined,
  content: string | null | undefined,
): string | null {
  const cleanCode = code?.trim().toUpperCase();
  if (cleanCode && /^[A-Z0-9]{4,32}$/.test(cleanCode)) {
    return cleanCode;
  }
  const text = (content ?? '').toUpperCase();
  const match = /\b([A-Z]{2,6}\d{6,14})\b/.exec(text);
  return match ? match[1] : null;
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

export interface SePayAuthHeaders {
  authorization?: string;
  signature?: string;
  timestamp?: string;
}

/**
 * Verifies SePay webhook authenticity using EITHER:
 * 1. HMAC-SHA256 (`X-SePay-Signature` + optional `X-SePay-Timestamp`) over raw request Buffer, OR
 * 2. `Authorization: Apikey <secret>` header.
 */
export function verifySePayWebhookAuth(
  rawBody: Buffer,
  headers: SePayAuthHeaders,
  secret: string,
): boolean {
  const trimmedSecret = secret.trim();
  if (!trimmedSecret) {
    return false;
  }

  // Path 1: HMAC-SHA256 signature verification against intact raw body
  if (headers.signature) {
    const provided = headers.signature.trim().replace(/^sha256=/i, '').toLowerCase();
    const directDigest = createHmac('sha256', trimmedSecret).update(rawBody).digest('hex');
    if (safeEqualStrings(provided, directDigest)) {
      return true;
    }
    if (headers.timestamp) {
      const tsPayload = Buffer.concat([
        Buffer.from(`${headers.timestamp.trim()}.`, 'utf8'),
        rawBody,
      ]);
      const tsDigest = createHmac('sha256', trimmedSecret).update(tsPayload).digest('hex');
      if (safeEqualStrings(provided, tsDigest)) {
        return true;
      }
    }
    return false;
  }

  // Path 2: Authorization: Apikey <secret>
  if (headers.authorization) {
    const match = /^Apikey\s+(.+)$/i.exec(headers.authorization.trim());
    if (match) {
      return safeEqualStrings(match[1].trim(), trimmedSecret);
    }
  }

  return false;
}
