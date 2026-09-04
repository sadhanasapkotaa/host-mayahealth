import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type AllergyDocument = HydratedDocument<Allergy>;

@Schema({
  timestamps: true,
  collection: 'allergies',
})
export class Allergy {
  @Prop({
    type: Types.ObjectId,
    ref: 'Member',
    required: true,
    index: true,
  })
  memberId: Types.ObjectId;

  @Prop({
    required: true,
    trim: true,
  })
  allergen: string;

  @Prop({
    trim: true,
  })
  reaction?: string;

  @Prop({
    enum: ['mild', 'moderate', 'severe'],
  })
  severity?: 'mild' | 'moderate' | 'severe';
}

export const AllergySchema = SchemaFactory.createForClass(Allergy);
