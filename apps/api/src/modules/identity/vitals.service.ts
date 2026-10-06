import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Member, MemberDocument } from './member.schema.js';
import {
  VITAL_KEYS,
  type CurrentVitals,
  type VitalsUpdate,
} from '@mayahealth/types/customer';

export function validateVitals(input: unknown): VitalsUpdate {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new BadRequestException('Enter valid measurements');
  const values = input as Record<string, unknown>;
  if (
    Object.keys(values).some(
      (key) => !VITAL_KEYS.includes(key as (typeof VITAL_KEYS)[number]),
    )
  )
    throw new BadRequestException('Unknown measurement');
  if (!Object.keys(values).length)
    throw new BadRequestException('Enter at least one measurement');
  if ((values.systolic === undefined) !== (values.diastolic === undefined))
    throw new BadRequestException('Enter both blood pressure readings');
  for (const key of VITAL_KEYS) {
    const value = values[key];
    if (
      value !== undefined &&
      (typeof value !== 'number' ||
        !Number.isFinite(value) ||
        value <= 0 ||
        (key === 'spo2' && value > 100))
    )
      throw new BadRequestException(
        'Enter valid positive measurements; SpO2 cannot exceed 100%',
      );
  }
  return values as VitalsUpdate;
}

export function vitalSnapshot(
  values: VitalsUpdate,
  source: 'customer' | 'pharmacist' | 'legacy',
  date = new Date(),
): CurrentVitals {
  const snapshot: CurrentVitals = { ...values, metadata: {} };
  for (const key of VITAL_KEYS)
    if (values[key] !== undefined)
      snapshot.metadata![key] = { updatedAt: date.toISOString(), source };
  return snapshot;
}

@Injectable()
export class VitalsService {
  constructor(
    @InjectModel(Member.name) private readonly members: Model<MemberDocument>,
  ) {}
  private checkId(id: string) {
    if (!Types.ObjectId.isValid(id))
      throw new BadRequestException('Invalid member');
  }
  async get(id: string): Promise<CurrentVitals> {
    this.checkId(id);
    const member = await this.members
      .findById(id)
      .select('currentVitals')
      .lean();
    if (!member) throw new NotFoundException('Member not found');
    return member.currentVitals ?? {};
  }
  async update(
    id: string,
    input: unknown,
    source: 'customer' | 'pharmacist',
  ): Promise<CurrentVitals> {
    this.checkId(id);
    const values = validateVitals(input);
    const snapshot = vitalSnapshot(values, source);
    const set: Record<string, unknown> = {};
    for (const key of VITAL_KEYS)
      if (values[key] !== undefined) {
        set[`currentVitals.${key}`] = values[key];
        set[`currentVitals.metadata.${key}`] = snapshot.metadata![key];
      }
    const member = await this.members
      .findByIdAndUpdate(id, { $set: set }, { returnDocument: 'after' })
      .select('currentVitals')
      .lean();
    if (!member) throw new NotFoundException('Member not found');
    return member.currentVitals ?? {};
  }
}
