import { Injectable } from '@nestjs/common';
import type { OtpChannel } from './otp-channel.js';
import { SparrowSmsService } from './sparrow-sms.service.js';

@Injectable()
export class SparrowOtpChannel extends SparrowSmsService implements OtpChannel {
  readonly verifiedVia = 'sms' as const;
}
