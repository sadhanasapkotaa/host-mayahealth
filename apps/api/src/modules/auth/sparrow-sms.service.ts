import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { maskPhone, normalizePhone } from '../../common/phone.util.js';

@Injectable()
export class SparrowSmsService {
  private readonly logger = new Logger(SparrowSmsService.name);

  constructor(private readonly config: ConfigService) {}

  async send(phone: string, text: string, event = 'otp_send'): Promise<void> {
    const normalized = normalizePhone(phone);
    if (!normalized)
      throw new BadRequestException('Enter a valid Nepal mobile number');
    const log = {
      event,
      phone: maskPhone(normalized),
      channel: 'sms',
    };
    let status: number | undefined;
    let body: unknown;
    try {
      const token = this.config.getOrThrow<string>('SPARROW_TOKEN').trim();
      if (!token) throw new Error('SMS delivery is not configured');
      // retries and redirects can duplicate paid sends or leak credentials to another host.
      const response = await fetch(
        this.config.getOrThrow<string>('SPARROW_URL'),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            token,
            from: this.config.getOrThrow<string>('SPARROW_FROM'),
            to: normalized,
            text,
          }),
          signal: AbortSignal.timeout(5_000),
          redirect: 'error',
        },
      );
      status = response.status;
      body = await response.json();
    } catch {
      // raw fetch errors and provider bodies may contain credentials or the sms text.
      this.logger.warn({
        ...log,
        outcome: 'network_or_invalid_response',
        response_code: null,
      });
      throw new ServiceUnavailableException(
        'Unable to send a code. Please try again later.',
      );
    }

    const code =
      typeof body === 'object' &&
      body !== null &&
      'response_code' in body &&
      typeof body.response_code === 'number'
        ? body.response_code
        : null;
    if (status === 200 && code === 200) {
      // sparrow acknowledges queueing only; sms has no delivery receipt.
      this.logger.log({ ...log, outcome: 'queued', response_code: code });
      return;
    }
    this.logger.warn({ ...log, outcome: 'rejected', response_code: code });
    if (code === 1007 || code === 1011) {
      throw new BadRequestException('Enter a valid Nepal mobile number');
    }
    this.logger.error({
      ...log,
      event: event === 'otp_send' ? 'otp_ops_alert' : 'family_invite_ops_alert',
      outcome: code === 1012 || code === 1013 ? 'credits' : 'provider_failure',
      response_code: code,
    });
    if (code === 1012 || code === 1013) {
      throw new ServiceUnavailableException(
        'SMS is temporarily unavailable. Please try again later.',
      );
    }
    throw new ServiceUnavailableException(
      'Unable to send a code. Please try again later.',
    );
  }
}
