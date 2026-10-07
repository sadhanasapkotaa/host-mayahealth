import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import type { OtpPurpose } from '@mayahealth/types/customer';
export type PasswordActionDocument = HydratedDocument<PasswordAction>;
@Schema({ collection: 'password_actions' })
export class PasswordAction {
  @Prop({ required: true, unique: true })
  tokenHash: string;
  @Prop({ required: true })
  phone: string;
  @Prop({
    required: true,
    type: String,
    enum: ['register', 'password_setup', 'password_reset'],
  })
  purpose: OtpPurpose;
  @Prop({ type: String })
  memberId?: string;
  @Prop({ type: String, select: false })
  previousPasswordHash?: string;
  @Prop({ type: String })
  fullName?: string;
  @Prop({ required: true, type: String, enum: ['sms', 'whatsapp'] })
  verifiedVia: 'sms' | 'whatsapp';
  @Prop({ required: true })
  expiresAt: Date;
}
export const PasswordActionSchema =
  SchemaFactory.createForClass(PasswordAction);
PasswordActionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
