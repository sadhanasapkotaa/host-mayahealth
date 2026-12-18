import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { normalizePhone, maskPhone } from '@mayahealth/types/phone';
import type {
  OrganizationImportResult,
  OrganizationImportRow,
} from '@mayahealth/types/customer';
import { Model, isObjectIdOrHexString } from 'mongoose';
import { Member } from '../identity/member.schema.js';
import type {
  Membership,
  Organization,
  OrganizationInvitationRecord,
} from './organization.schema.js';
import { OrganizationsService } from './organizations.service.js';

const primary = { isActive: true, primaryMemberId: { $exists: false } };
const invitationLifetime = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class OrganizationInvitationsService {
  constructor(
    @InjectModel('OrganizationInvitation')
    private readonly invitations: Model<OrganizationInvitationRecord>,
    @InjectModel('Organization')
    private readonly organizations: Model<Organization>,
    @InjectModel('OrganizationMembership')
    private readonly memberships: Model<Membership>,
    @InjectModel(Member.name) private readonly members: Model<Member>,
    private readonly roster: OrganizationsService,
  ) {}

  async onModuleInit() {
    await this.invitations.createIndexes();
  }

  async import(
    organizationId: string,
    managerId: string,
    rows: OrganizationImportRow[],
    commit: boolean,
  ) {
    await this.roster.requireManager(organizationId, managerId);
    const inputs = rows.map((row) => ({
      mayaId: row.mayaId?.trim(),
      phone: normalizePhone(row.phone?.replace(/[\s-]+/g, '')),
      hasPhone: !!row.phone?.trim(),
    }));
    const mayaIds = inputs.flatMap(({ mayaId }) => (mayaId ? [mayaId] : []));
    const phones = inputs.flatMap(({ phone }) => (phone ? [phone] : []));
    const now = new Date();
    const [members, invitations] = await Promise.all([
      this.members
        .find({
          ...primary,
          $or: [
            { mayaId: { $in: mayaIds } },
            { phone_number: { $in: phones } },
          ],
        })
        .select('mayaId phone_number phoneVerified')
        .lean(),
      this.invitations
        .find({
          organizationId,
          phone: { $in: phones },
          open: true,
          expiresAt: { $gt: now },
        })
        .select('+phone')
        .lean(),
    ]);
    const byMayaId = new Map(members.map((member) => [member.mayaId, member]));
    const byPhone = new Map(
      members.map((member) => [member.phone_number, member]),
    );
    const active = new Set(
      await this.memberships.distinct('memberId', {
        organizationId,
        endedAt: null,
        memberId: { $in: members.map((member) => String(member._id)) },
      }),
    );
    const invited = new Set(invitations.map((invitation) => invitation.phone));
    const seen = new Set<string>();
    const classified = inputs.map(({ mayaId, phone, hasPhone }, index) => {
      const row = index + 1;
      const member = mayaId
        ? byMayaId.get(mayaId)
        : phone
          ? byPhone.get(phone)
          : undefined;
      const memberId = member && String(member._id);
      let status: OrganizationImportResult['status'];
      if ((!mayaId && !phone) || (hasPhone && !phone)) status = 'invalid';
      else if (mayaId && (!member || (phone && member.phone_number !== phone)))
        status = 'no_match';
      else {
        const key = memberId ?? `phone:${phone}`;
        if (seen.has(key)) status = 'duplicate';
        else if (memberId && active.has(memberId)) status = 'already_member';
        else if (mayaId)
          status =
            member?.phoneVerified === true
              ? 'ready_member'
              : 'verification_required';
        else
          status =
            phone && invited.has(phone) ? 'already_invited' : 'ready_invite';
        if (status !== 'verification_required') seen.add(key);
      }
      return { row, status, memberId, phone };
    });

    const results: OrganizationImportResult[] = [];
    for (let offset = 0; offset < classified.length; offset += 20) {
      const batch = classified.slice(offset, offset + 20);
      results.push(
        ...(await Promise.all(
          batch.map(
            async ({
              row,
              status,
              memberId,
              phone,
            }): Promise<OrganizationImportResult> => {
              if (commit && status === 'ready_member' && memberId) {
                const added = await this.roster.linkMember(
                  organizationId,
                  memberId,
                  managerId,
                );
                return { row, status: added ? 'added' : 'already_member' };
              }
              if (commit && status === 'ready_invite' && phone) {
                const invited = await this.invite(
                  organizationId,
                  managerId,
                  phone,
                  now,
                );
                return { row, status: invited ? 'invited' : 'already_invited' };
              }
              return { row, status };
            },
          ),
        )),
      );
    }
    return results;
  }

  private async invite(
    organizationId: string,
    addedBy: string,
    phone: string,
    now: Date,
  ) {
    const expiresAt = new Date(now.getTime() + invitationLifetime);
    try {
      const result = await this.invitations.updateOne(
        {
          organizationId,
          phone,
          open: true,
          expiresAt: { $lte: now },
          acceptedBy: { $exists: false },
        },
        { $set: { organizationId, phone, open: true, addedBy, expiresAt } },
        { upsert: true },
      );
      return result.modifiedCount > 0 || result.upsertedCount > 0;
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      return false;
    }
  }

  async pending(organizationId: string, managerId: string) {
    await this.roster.requireManager(organizationId, managerId);
    const rows = await this.invitations
      .find({ organizationId, open: true, expiresAt: { $gt: new Date() } })
      .select('+phone')
      .sort({ createdAt: -1 })
      .lean();
    return rows.map((row) => ({
      id: String(row._id),
      phone: maskPhone(row.phone),
      expiresAt: row.expiresAt.toISOString(),
    }));
  }

  async revoke(organizationId: string, managerId: string, id: string) {
    await this.roster.requireManager(organizationId, managerId);
    if (!isObjectIdOrHexString(id))
      throw new NotFoundException('Invitation not found');
    const result = await this.invitations.updateOne(
      { _id: id, organizationId, open: true, acceptedBy: { $exists: false } },
      { $set: { open: false } },
    );
    if (!result.matchedCount)
      throw new ConflictException('Invitation is no longer pending');
  }

  private async verifiedPhone(memberId: string) {
    const member = await this.members
      .findOne({ ...primary, _id: memberId, phoneVerified: true })
      .select('phone_number')
      .lean();
    return normalizePhone(member?.phone_number);
  }

  async mine(memberId: string) {
    const phone = await this.verifiedPhone(memberId);
    if (!phone) return [];
    const rows = await this.invitations
      .find({
        phone,
        open: true,
        $or: [
          { acceptedBy: memberId },
          { acceptedBy: { $exists: false }, expiresAt: { $gt: new Date() } },
        ],
      })
      .lean();
    const organizations = await this.organizations
      .find({
        _id: { $in: rows.map((row) => row.organizationId) },
        isActive: { $ne: false },
      })
      .select('name')
      .lean();
    const names = new Map(
      organizations.map((org) => [String(org._id), org.name]),
    );
    return rows.flatMap((row) => {
      const name = names.get(row.organizationId);
      return name
        ? [
            {
              id: String(row._id),
              organization: { id: row.organizationId, name },
              expiresAt: row.expiresAt.toISOString(),
            },
          ]
        : [];
    });
  }

  async accept(id: string, memberId: string) {
    if (!isObjectIdOrHexString(id))
      throw new NotFoundException('Invitation not found');
    const phone = await this.verifiedPhone(memberId);
    if (!phone)
      throw new ConflictException('Sign in with your verified phone to accept');
    const invitation = await this.invitations
      .findOne({ _id: id, phone })
      .lean();
    if (invitation?.acceptedAt && invitation.acceptedBy === memberId) return;
    if (
      !invitation?.open ||
      !(await this.organizations.exists({
        _id: invitation.organizationId,
        isActive: { $ne: false },
      }))
    )
      throw new NotFoundException('Invitation not found');

    // Bind acceptance before creating the idempotent membership. A retry can finish either write.
    const claimed = await this.invitations
      .findOneAndUpdate(
        {
          _id: id,
          phone,
          open: true,
          $or: [
            { acceptedBy: memberId },
            { acceptedBy: { $exists: false }, expiresAt: { $gt: new Date() } },
          ],
        },
        { $set: { acceptedBy: memberId } },
        { returnDocument: 'after' },
      )
      .lean();
    if (!claimed) {
      if (
        await this.invitations.exists({
          _id: id,
          phone,
          acceptedBy: memberId,
          acceptedAt: { $exists: true },
        })
      )
        return;
      throw new NotFoundException('Invitation not found');
    }
    await this.roster.linkMember(
      claimed.organizationId,
      memberId,
      claimed.addedBy,
      id,
    );
    await this.invitations.updateOne(
      { _id: id, open: true, acceptedBy: memberId },
      {
        $set: { open: false, acceptedAt: new Date() },
      },
    );
  }
}
