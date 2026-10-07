import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import {
  createHmac,
  randomBytes,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import { Model } from 'mongoose';
import { normalizePhone } from '../../common/phone.util.js';
import { OTP_CHANNEL, OTP_TEXT } from './otp-channel.js';
import type { OtpChannel } from './otp-channel.js';
import { OtpChallenge, OtpIpLimit } from './otp.schema.js';
import type { OtpChallengeDocument, OtpIpLimitDocument } from './otp.schema.js';
import type { RequestOtpDto, VerifyOtpDto } from './dto/otp.dto.js';

const HOUR = 60 * 60 * 1_000;
const MINUTE = 60 * 1_000;
const TTL = 5 * MINUTE;
const INVALID_CODE =
  'Invalid or expired code. Please request a new code if needed.';

function recent(since: Date) {
  return {
    $filter: {
      input: { $ifNull: ['$requestedAt', []] },
      as: 'at',
      cond: { $gt: ['$$at', since] },
    },
  };
}

function duplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000
  );
}

export class OtpRateLimitException extends HttpException {
  constructor(
    retryAfter: number,
    message = 'Too many code requests. Please try again later.',
  ) {
    super(
      {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        message,
        retryAfter,
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

@Injectable()
export class OtpService implements OnModuleInit {
  private readonly secret: Buffer;
  private readonly logger = new Logger(OtpService.name);

  constructor(
    @InjectModel(OtpChallenge.name)
    private readonly challenges: Model<OtpChallengeDocument>,
    @InjectModel(OtpIpLimit.name)
    private readonly ipLimits: Model<OtpIpLimitDocument>,
    @Inject(OTP_CHANNEL) private readonly channel: OtpChannel,
    config: ConfigService,
  ) {
    this.secret = Buffer.from(
      config.getOrThrow<string>('OTP_HMAC_SECRET'),
      'base64',
    );
  }

  async onModuleInit() {
    // unique indexes prevent concurrent reservations from creating separate limiter rows.
    try {
      await this.challenges.createIndexes();
      await this.ipLimits.createIndexes();
    } catch {
      this.failStorage();
    }
  }

  private failStorage(): never {
    this.logger.error({
      event: 'otp_ops_alert',
      outcome: 'storage_unavailable',
    });
    throw new ServiceUnavailableException(
      'Verification is temporarily unavailable. Please try again later.',
    );
  }

  private digest(phone: string, generation: string, salt: string, otp: string) {
    return createHmac('sha256', this.secret)
      .update(JSON.stringify([phone, generation, salt, otp]))
      .digest();
  }

  private async reserveIp(ip: string, verification = false) {
    const now = new Date();
    const window = verification ? MINUTE : HOUR;
    const budget = verification ? 60 : 20;
    const key = createHmac('sha256', this.secret)
      .update(
        `${verification ? 'verify' : 'send'}:${ip.replace(/^::ffff:/, '')}`,
      )
      .digest('hex');
    const since = new Date(now.getTime() - window);
    const minuteSince = new Date(now.getTime() - MINUTE);
    try {
      await this.ipLimits.updateOne(
        { key },
        {
          $setOnInsert: {
            key,
            requestedAt: [],
            deleteAfter: new Date(now.getTime() + window + MINUTE),
          },
        },
        { upsert: true },
      );
    } catch (error) {
      if (!duplicateKey(error)) this.failStorage();
    }
    let reserved: OtpIpLimitDocument | null;
    try {
      // a rejected phone request still consumes the ip budget to bound number-scanning traffic.
      reserved = await this.ipLimits.findOneAndUpdate(
        {
          key,
          $expr: {
            $and: [
              { $lt: [{ $size: recent(since) }, budget] },
              ...(!verification
                ? [{ $lt: [{ $size: recent(minuteSince) }, 5] }]
                : []),
            ],
          },
        },
        [
          {
            $set: {
              requestedAt: { $concatArrays: [recent(since), [now]] },
              deleteAfter: new Date(now.getTime() + window + MINUTE),
            },
          },
        ],
        { updatePipeline: true },
      );
    } catch {
      this.failStorage();
    }
    if (reserved) return;
    let row: OtpIpLimitDocument | null;
    try {
      row = await this.ipLimits.findOne({ key });
    } catch {
      this.failStorage();
    }
    const times = (row?.requestedAt ?? [])
      .map((at) => at.getTime())
      .filter((at) => at > since.getTime())
      .sort((a, b) => a - b);
    const burst = times.filter((at) => at > minuteSince.getTime());
    const wait = Math.max(
      times.length >= budget
        ? times[times.length - budget]! + window - now.getTime()
        : 0,
      !verification && burst.length >= 5
        ? burst[burst.length - 5]! + MINUTE - now.getTime()
        : 0,
    );
    throw new OtpRateLimitException(Math.max(1, Math.ceil(wait / 1_000)));
  }

  async reserveLogin(phone: string, ip: string) {
    // Separate persistent budgets from SMS; password login never calls the channel.
    const now = new Date();
    const window = 15 * MINUTE;
    const since = new Date(now.getTime() - window);
    for (const [identity, budget] of [
      [`phone:${phone}`, 10],
      [`ip:${ip.replace(/^::ffff:/, '')}`, 30],
    ] as const) {
      const key = createHmac('sha256', this.secret)
        .update(`password-login:${identity}`)
        .digest('hex');
      try {
        await this.ipLimits.updateOne(
          { key },
          {
            $setOnInsert: {
              key,
              requestedAt: [],
              deleteAfter: new Date(now.getTime() + window),
            },
          },
          { upsert: true },
        );
      } catch (error) {
        if (!duplicateKey(error)) this.failStorage();
      }
      try {
        const reserved = await this.ipLimits.findOneAndUpdate(
          { key, $expr: { $lt: [{ $size: recent(since) }, budget] } },
          [
            {
              $set: {
                requestedAt: { $concatArrays: [recent(since), [now]] },
                deleteAfter: new Date(now.getTime() + window),
              },
            },
          ],
          { updatePipeline: true },
        );
        if (reserved) continue;
        const row = await this.ipLimits.findOne({ key });
        const oldest = (row?.requestedAt ?? [])
          .filter((at) => at > since)
          .sort((a, b) => a.getTime() - b.getTime())[0];
        throw new OtpRateLimitException(
          Math.max(
            1,
            Math.ceil(
              ((oldest?.getTime() ?? now.getTime()) + window - now.getTime()) /
                1000,
            ),
          ),
          'Too many login attempts. Please try again later.',
        );
      } catch (error) {
        if (error instanceof HttpException) throw error;
        this.failStorage();
      }
    }
  }

  async request(input: RequestOtpDto, ip: string, eligible = true) {
    const phone = normalizePhone(input.phoneNumber);
    if (!phone)
      throw new BadRequestException('Enter a valid Nepal mobile number');
    await this.reserveIp(ip);
    const now = new Date();
    const generation = randomUUID();
    const since = new Date(now.getTime() - HOUR);
    try {
      await this.challenges.updateOne(
        { phone },
        {
          $setOnInsert: {
            phone,
            requestedAt: [],
            attempts: 0,
            state: 'burned',
            deleteAfter: new Date(now.getTime() + HOUR + MINUTE),
          },
        },
        { upsert: true },
      );
    } catch (error) {
      if (!duplicateKey(error)) this.failStorage();
    }
    let reserved: OtpChallengeDocument | null;
    try {
      // one conditional update reserves cooldown and invalidates the old code without a transaction.
      reserved = await this.challenges.findOneAndUpdate(
        {
          phone,
          $expr: {
            $and: [
              { $lte: [{ $ifNull: ['$resendAfter', new Date(0)] }, now] },
              { $lt: [{ $size: recent(since) }, 5] },
            ],
          },
        },
        [
          {
            $set: {
              requestedAt: { $concatArrays: [recent(since), [now]] },
              resendAfter: new Date(now.getTime() + MINUTE),
              deleteAfter: new Date(now.getTime() + HOUR + MINUTE),
              expiresAt: new Date(now.getTime() + TTL),
              generation,
              fullName: { $literal: input.fullName ?? '' },
              purpose: { $literal: input.purpose },
              attempts: 0,
              state: 'pending',
            },
          },
          { $unset: ['digest', 'salt'] },
        ],
        { updatePipeline: true },
      );
    } catch {
      this.failStorage();
    }
    if (!reserved) {
      let row: OtpChallengeDocument | null;
      try {
        row = await this.challenges.findOne({ phone });
      } catch {
        this.failStorage();
      }
      const times = (row?.requestedAt ?? [])
        .map((at) => at.getTime())
        .filter((at) => at > since.getTime())
        .sort((a, b) => a - b);
      const wait = Math.max(
        (row?.resendAfter?.getTime() ?? 0) - now.getTime(),
        times.length >= 5 ? times[times.length - 5]! + HOUR - now.getTime() : 0,
      );
      throw new OtpRateLimitException(Math.max(1, Math.ceil(wait / 1_000)));
    }

    if (!eligible) {
      // Preserve budgets and a neutral response without spending SMS on ineligible identities.
      try {
        await this.challenges.updateOne(
          { phone, generation },
          { $set: { state: 'burned' }, $unset: { fullName: 1 } },
        );
      } catch {
        this.failStorage();
      }
      return {
        message: 'A verification code has been requested. Check your SMS.',
        expiresIn: 300,
        retryAfter: 60,
      };
    }

    const otp = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const salt = randomBytes(16).toString('hex');
    try {
      const stored = await this.challenges.updateOne(
        { phone, generation, state: 'pending' },
        {
          $set: {
            salt,
            digest: this.digest(phone, generation, salt, otp).toString('hex'),
          },
        },
      );
      if (stored.modifiedCount !== 1) this.failStorage();
    } catch {
      this.failStorage();
    }

    try {
      await this.channel.send(phone, OTP_TEXT.replace('{otp}', otp));
    } catch (error) {
      try {
        await this.challenges.updateOne(
          { phone, generation },
          {
            $set: { state: 'burned' },
            $unset: { digest: 1, salt: 1, fullName: 1 },
          },
        );
      } catch {
        this.failStorage();
      }
      throw error;
    }

    try {
      const active = await this.challenges.updateOne(
        { phone, generation, state: 'pending' },
        { $set: { state: 'active' } },
      );
      if (active.modifiedCount !== 1) this.failStorage();
    } catch {
      this.failStorage();
    }
    const remainingMs = now.getTime() - Date.now();
    return {
      message: 'A verification code has been requested. Check your SMS.',
      expiresIn: Math.max(0, Math.floor((TTL + remainingMs) / 1_000)),
      retryAfter: Math.max(0, Math.ceil((MINUTE + remainingMs) / 1_000)),
    };
  }

  async verify(input: VerifyOtpDto, ip: string) {
    const phone = normalizePhone(input.phoneNumber);
    if (!phone || !/^\d{6}$/.test(input.otp))
      throw new UnauthorizedException(INVALID_CODE);
    await this.reserveIp(ip, true);
    let generation: string | undefined;
    // compare-and-swap retries count every guess without letting concurrent requests reuse a code.
    for (let retry = 0; retry < 6; retry++) {
      let challenge: OtpChallengeDocument | null;
      try {
        challenge = await this.challenges
          .findOne({
            phone,
            purpose: input.purpose,
            state: 'active',
            expiresAt: { $gt: new Date() },
            attempts: { $lt: 5 },
          })
          .select('+digest +salt');
      } catch {
        this.failStorage();
      }
      if (
        !challenge?.digest ||
        !challenge.salt ||
        !challenge.generation ||
        !challenge.purpose
      ) {
        throw new UnauthorizedException(INVALID_CODE);
      }
      generation ??= challenge.generation;
      if (generation !== challenge.generation)
        throw new UnauthorizedException(INVALID_CODE);
      const expected = Buffer.from(challenge.digest, 'hex');
      const actual = this.digest(phone, generation, challenge.salt, input.otp);
      const matches =
        expected.length === actual.length && timingSafeEqual(expected, actual);
      const attempts = challenge.attempts + 1;
      const ended = matches || attempts === 5;
      let updated;
      try {
        updated = await this.challenges.updateOne(
          {
            phone,
            generation,
            state: 'active',
            attempts: challenge.attempts,
            expiresAt: { $gt: new Date() },
          },
          {
            $set: {
              attempts,
              state: matches ? 'consumed' : ended ? 'burned' : 'active',
            },
            ...(ended ? { $unset: { digest: 1, salt: 1, fullName: 1 } } : {}),
          },
        );
      } catch {
        this.failStorage();
      }
      if (updated.modifiedCount !== 1) continue;
      if (!matches) throw new UnauthorizedException(INVALID_CODE);
      return {
        phone,
        fullName: challenge.fullName,
        purpose: input.purpose,
        verifiedVia: this.channel.verifiedVia,
      };
    }
    throw new UnauthorizedException(INVALID_CODE);
  }
}
