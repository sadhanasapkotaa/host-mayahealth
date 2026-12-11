import { HttpException, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { ThrottlerStorage } from '@nestjs/throttler/dist/throttler-storage.interface.js';
import { seconds } from '@nestjs/throttler/dist/utilities.js';
import { Model, Schema } from 'mongoose';
import { createHash } from 'node:crypto';
import { integerSetting } from './signing-keys.service.js';

export const LIMIT_MODEL = 'MidasTokenLimit';
export const limitSchema = new Schema(
  { _id: String, hits: [Number], allowed: Boolean, expiresAt: Date },
  { collection: 'midas_token_limits', timestamps: true },
);
limitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

@Injectable()
export class MongoTokenLimitStorage implements ThrottlerStorage {
  constructor(
    @InjectModel(LIMIT_MODEL)
    private readonly buckets: Model<{
      _id: string;
      hits: number[];
      allowed: boolean;
      expiresAt: Date;
    }>,
  ) {}
  async onModuleInit() {
    await this.buckets.createIndexes();
  }
  async increment(key: string, ttl: number, limit: number) {
    const now = Date.now();
    // Updating one document serializes competing requests across replicas.
    const bucket = await this.buckets
      .findOneAndUpdate(
        { _id: key },
        [
          {
            $set: {
              hits: {
                $filter: {
                  input: { $ifNull: ['$hits', []] },
                  as: 'hit',
                  cond: { $gt: ['$$hit', now - ttl] },
                },
              },
            },
          },
          {
            $set: {
              allowed: { $lt: [{ $size: '$hits' }, limit] },
              expiresAt: new Date(now + ttl),
            },
          },
          {
            $set: {
              hits: {
                $cond: [
                  '$allowed',
                  { $concatArrays: ['$hits', [now]] },
                  '$hits',
                ],
              },
            },
          },
        ],
        { upsert: true, returnDocument: 'after', updatePipeline: true },
      )
      .lean()
      .exec();
    const retry = Math.max(
      1,
      Math.ceil((Math.min(...bucket.hits) + ttl - now) / 1000),
    );
    return {
      totalHits: bucket.hits.length,
      timeToExpire: retry,
      isBlocked: !bucket.allowed,
      timeToBlockExpire: retry,
    };
  }
}
export class MidasRateLimit extends HttpException {
  constructor(readonly retryAfter: number) {
    super({ error: 'rate_limited' }, 429);
  }
}
@Injectable()
export class TokenLimits {
  private readonly limits: Record<'ip' | 'issuer', number>;
  constructor(
    @Inject(ThrottlerStorage) private readonly storage: ThrottlerStorage,
    config: ConfigService,
  ) {
    this.limits = {
      ip: integerSetting(config, 'MIDAS_RATE_LIMIT_IP', 1, 10),
      issuer: integerSetting(config, 'MIDAS_RATE_LIMIT_ISSUER', 1, 10),
    };
  }
  async check(kind: 'ip' | 'issuer', id: string) {
    const ttl = seconds(60);
    const key = kind + ':' + createHash('sha256').update(id).digest('hex');
    const result = await this.storage.increment(
      key,
      ttl,
      this.limits[kind],
      ttl,
      kind,
    );
    if (result.isBlocked) throw new MidasRateLimit(result.timeToBlockExpire);
  }
}
