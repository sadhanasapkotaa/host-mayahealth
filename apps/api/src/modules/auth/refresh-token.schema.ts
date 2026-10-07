import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type RefreshTokenDocument = HydratedDocument<RefreshToken>;

@Schema({
  timestamps: true,
  collection: 'refresh_tokens',
})
export class RefreshToken {
  @Prop({
    required: true,
    type: Types.ObjectId,
    index: true,
  })
  memberId: Types.ObjectId;

  @Prop({ default: 0 })
  passwordVersion: number;

  @Prop({
    required: true,
    index: true,
  })
  sessionId: string;

  @Prop({
    required: true,
    unique: true,
    index: true,
  })
  tokenHash: string;

  @Prop({
    required: true,
    type: Date,
    expires: 0,
  })
  expiresAt: Date;

  @Prop({
    default: null,
    type: Date,
  })
  revokedAt: Date | null;

  @Prop({
    default: null,
    type: String,
  })
  replacedByTokenHash: string | null;
}

export const RefreshTokenSchema = SchemaFactory.createForClass(RefreshToken);
