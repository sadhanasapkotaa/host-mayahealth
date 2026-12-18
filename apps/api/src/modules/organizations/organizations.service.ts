import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, isObjectIdOrHexString } from 'mongoose';
import { Member } from '../identity/member.schema.js';
import type { Membership, Organization } from './organization.schema.js';

@Injectable()
export class OrganizationsService {
  constructor(
    @InjectModel('Organization')
    private readonly organizations: Model<Organization>,
    @InjectModel('OrganizationMembership')
    private readonly memberships: Model<Membership>,
    @InjectModel(Member.name) private readonly members: Model<Member>,
  ) {}

  async onModuleInit() {
    await Promise.all([this.organizations.createIndexes(), this.memberships.createIndexes()]);
  }

  async directory(managerId?: string) {
    const rows = await this.organizations
      .find({ isActive: { $ne: false }, ...(managerId && { managerId }) })
      .select('name')
      .sort({ nameKey: 1 })
      .lean();
    return rows.map((row) => ({ id: String(row._id), name: row.name }));
  }

  async adminDirectory() {
    const rows = await this.organizations.find().select('name isActive').sort({ nameKey: 1 }).lean();
    return rows.map((row) => ({ id: String(row._id), name: row.name, isActive: row.isActive !== false }));
  }

  async setActive(id: string, isActive: boolean) {
    if (!isObjectIdOrHexString(id)) throw new NotFoundException('Organization not found');
    const row = await this.organizations.findByIdAndUpdate(id, { $set: { isActive } }, { returnDocument: 'after' });
    if (!row) throw new NotFoundException('Organization not found');
    return { id: String(row._id), name: row.name, isActive: row.isActive };
  }

  private async findMember(mayaId: string) {
    const member = await this.members
      .findOne({
        mayaId: mayaId.trim(),
        isActive: true,
        primaryMemberId: { $exists: false },
      })
      .select('_id')
      .lean();
    if (!member)
      throw new NotFoundException(
        'Active member with this Maya ID was not found',
      );
    return String(member._id);
  }

  async create(name: string, mayaId: string, staffId: string) {
    const displayName = name.trim();
    if (!displayName)
      throw new BadRequestException('Organization name is required');
    const nameKey = displayName.normalize('NFKC').toLowerCase();
    const managerId = await this.findMember(mayaId);
    try {
      const row = await this.organizations.create({
        name: displayName,
        nameKey,
        managerId,
        createdByStaffId: staffId,
      });
      return { id: String(row._id), name: row.name };
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      const row = await this.organizations
        .findOne({ nameKey, managerId, createdByStaffId: staffId })
        .lean();
      if (row?.isActive === false)
        throw new ConflictException('Organization is inactive. Reactivate it from the directory.');
      if (row) return { id: String(row._id), name: row.name };
      throw new ConflictException('Organization name is already in use');
    }
  }

  async requireManager(organizationId: string, managerId: string) {
    if (
      !isObjectIdOrHexString(organizationId) ||
      !(await this.organizations.exists({ _id: organizationId, managerId, isActive: { $ne: false } }))
    )
      throw new NotFoundException('Managed organization not found');
  }

  async roster(organizationId: string, managerId: string) {
    await this.requireManager(organizationId, managerId);
    const rows = await this.memberships
      .find({ organizationId, endedAt: null })
      .sort({ joinedAt: 1 })
      .lean();
    const members = await this.members
      .find({ _id: { $in: rows.map((row) => row.memberId) } })
      .select('mayaId fullName')
      .lean();
    const byId = new Map(members.map((member) => [String(member._id), member]));
    return rows.flatMap((row) => {
      const member = byId.get(row.memberId);
      return member
        ? [
            {
              id: String(row._id),
              mayaId: member.mayaId,
              name: member.fullName,
              joinedAt: row.joinedAt,
            },
          ]
        : [];
    });
  }

  async add(organizationId: string, managerId: string, mayaId: string) {
    await this.requireManager(organizationId, managerId);
    const memberId = await this.findMember(mayaId);
    await this.linkMember(organizationId, memberId, managerId);
  }

  async linkMember(organizationId: string, memberId: string, addedBy: string, invitationId?: string) {
    const filter = { organizationId, memberId, endedAt: null };
    try {
      const result = await this.memberships.updateOne(
        filter,
        {
          $setOnInsert: { ...filter, joinedAt: new Date(), addedBy, ...(invitationId && { invitationId }) },
        },
        { upsert: true },
      );
      return result.upsertedCount > 0;
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      return false;
    }
  }

  async end(organizationId: string, managerId: string, membershipId: string) {
    await this.requireManager(organizationId, managerId);
    if (!isObjectIdOrHexString(membershipId))
      throw new BadRequestException('Invalid membership ID');
    await this.memberships.updateOne(
      { _id: membershipId, organizationId, endedAt: null },
      { $set: { endedAt: new Date(), endedBy: managerId } },
    );
  }

  async forMember(memberId: string) {
    const rows = await this.memberships
      .find({ memberId, endedAt: null })
      .lean();
    const joined = new Map(
      rows.map((row) => [row.organizationId, row.joinedAt]),
    );
    const organizations = await this.organizations
      .find({ _id: { $in: [...joined.keys()] }, isActive: { $ne: false } })
      .sort({ nameKey: 1 })
      .lean();
    return organizations.map((row) => ({
      id: String(row._id),
      name: row.name,
      joinedAt: joined.get(String(row._id))!.toISOString(),
    }));
  }
}
