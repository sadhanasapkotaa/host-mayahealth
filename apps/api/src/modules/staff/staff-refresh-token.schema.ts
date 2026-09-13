import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type StaffRefreshTokenDocument = HydratedDocument<StaffRefreshToken>;

@Schema({ timestamps: true, collection: 'staff_refresh_tokens' })
export class StaffRefreshToken {
  @Prop({ required: true, index: true })
  staffId: string;

  @Prop({ required: true, index: true })
  sessionId: string;

  @Prop({ required: true, unique: true, index: true })
  tokenHash: string;

  @Prop({ required: true, type: Date, expires: 0 })
  expiresAt: Date;

  @Prop({ default: null, type: Date })
  revokedAt: Date | null;

  @Prop({ default: null, type: String })
  replacedByTokenHash: string | null;
}

export const StaffRefreshTokenSchema = SchemaFactory.createForClass(StaffRefreshToken);

StaffRefreshTokenSchema.index({ staffId: 1, sessionId: 1 });

export const STAFF_REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

export function hashStaffRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

import { createHash } from 'node:crypto';
