import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type MemberDocument = HydratedDocument<Member>;

@Schema({
  timestamps: true,
  collection: 'members',
})
export class Member {
  @Prop({
    required: true,
    unique: true,
    index: true,
    trim: true,
  })
  mayaId: string;

  @Prop({
    required: true,
    trim: true,
  })
  fullName: string;

  @Prop({
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    index: true,
  })
  email: string;

  @Prop({
    required: true,
    select: false,
  })
  passwordHash: string;

  @Prop({
    default: 'en',
    enum: ['en', 'ne'],
  })
  preferredLanguage: 'en' | 'ne';

  @Prop({
    default: true,
  })
  isActive: boolean;
}

export const MemberSchema = SchemaFactory.createForClass(Member);