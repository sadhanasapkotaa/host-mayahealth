import type { Response } from 'express';
import { OtpRateLimitException } from '../auth/otp.service.js';

export async function withEnrollmentRetryAfter<T>(
  response: Response,
  work: () => Promise<T>,
) {
  try {
    return await work();
  } catch (error) {
    if (error instanceof OtpRateLimitException)
      response.setHeader(
        'Retry-After',
        String((error.getResponse() as { retryAfter: number }).retryAfter),
      );
    throw error;
  }
}
