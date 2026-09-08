import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type SupportTicketDocument = HydratedDocument<SupportTicket>;

@Schema({ timestamps: true })
export class SupportTicket {
  @Prop({ required: true, index: true })
  memberId: string;

  @Prop({ required: true, trim: true })
  subject: string;

  @Prop({ required: true, trim: true })
  message: string;

  @Prop({ required: true, enum: ['account', 'health-records', 'medications', 'family', 'rewards', 'other'] })
  category: string;

  @Prop({ required: true, enum: ['normal', 'urgent'], default: 'normal' })
  priority: string;

  @Prop({ required: true, enum: ['open', 'in-progress', 'resolved'], default: 'open' })
  status: string;
}

export const SupportTicketSchema = SchemaFactory.createForClass(SupportTicket);
SupportTicketSchema.index({ memberId: 1, createdAt: -1 });