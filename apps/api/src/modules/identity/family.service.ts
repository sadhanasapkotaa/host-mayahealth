import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { randomUUID } from 'node:crypto';
import { Member, type MemberDocument } from './member.schema.js';
import { normalizePhone, maskPhone } from '../../common/phone.util.js';
import { SparrowSmsService } from '../auth/sparrow-sms.service.js';
import type { FamilyInvitation, FamilyMember } from '@mayahealth/types/family';
import type { InviteFamilyDto } from './family.dto.js';

@Injectable()
export class FamilyService implements OnModuleInit {
  private readonly logger = new Logger(FamilyService.name);
  constructor(
    @InjectModel('FamilyLink') private readonly links: Model<any>,
    @InjectModel('FamilySendLimit') private readonly limits: Model<any>,
    @InjectModel(Member.name) private readonly members: Model<MemberDocument>,
    private readonly sms: SparrowSmsService,
    private readonly config: ConfigService,
  ) {}
  async onModuleInit() {
    // Do not serve invitations until the indexes that serialize races exist.
    await this.links.createIndexes();
    await this.limits.createIndexes();
    this.inviteBaseUrl();
  }
  private inviteBaseUrl() {
    const value =
      this.config.get<string>('FAMILY_INVITE_WEB_URL') ||
      (this.config.get('NODE_ENV') === 'production'
        ? ''
        : 'http://localhost:3000/family-invite');
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new Error(
        'Set FAMILY_INVITE_WEB_URL to the public family-invite HTTPS landing page',
      );
    }
    if (
      (url.protocol !== 'https:' &&
        !(
          this.config.get('NODE_ENV') !== 'production' &&
          url.protocol === 'http:'
        )) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      throw new Error(
        'FAMILY_INVITE_WEB_URL must be an absolute HTTPS URL without credentials, query or fragment',
      );
    return url;
  }
  private async actor(id: string) {
    const member = await this.members.findOne({
      _id: id,
      isActive: true,
      primaryMemberId: { $exists: false },
      phoneVerified: true,
    });
    const phone = normalizePhone(member?.phone_number ?? '');
    if (!member || !phone)
      throw new BadRequestException('A verified phone account is required');
    return { id, phone };
  }
  async getFamily(id: string): Promise<FamilyMember[]> {
    const links = await this.links
      .find({
        status: 'accepted',
        $or: [{ inviterId: id }, { recipientId: id }],
      })
      .lean();
    const otherIds = links.map((link) =>
      link.inviterId === id ? link.recipientId : link.inviterId,
    );
    const members = await this.members
      .find({
        _id: { $in: otherIds },
        isActive: true,
        primaryMemberId: { $exists: false },
      })
      .select('_id fullName')
      .lean();
    const names = new Map(
      members.map((member) => [String(member._id), member.fullName]),
    );
    return links.flatMap((link) => {
      const other = link.inviterId === id ? link.recipientId : link.inviterId;
      return names.has(other)
        ? [
            {
              _id: link.invitationId,
              fullName: names.get(other)!,
              relationship:
                link.inviterId === id ? link.inviterLabel : link.recipientLabel,
            },
          ]
        : [];
    });
  }
  private view(link: any, id: string, name?: string): FamilyInvitation {
    const outgoing = link.inviterId === id;
    return {
      _id: link.invitationId,
      direction: outgoing ? 'outgoing' : 'incoming',
      ...(outgoing
        ? {
            maskedPhone: maskPhone(link.recipientPhone),
            relationship: link.inviterLabel,
            delivery: link.delivery,
            resendAfter: link.resendAfter.toISOString(),
          }
        : { fullName: name ?? 'MayaHealth user' }),
      status:
        link.status === 'pending' && link.expiresAt <= new Date()
          ? 'expired'
          : link.status,
      expiresAt: link.expiresAt.toISOString(),
    };
  }
  async invitations(id: string) {
    const actor = await this.actor(id);
    const links = await this.links
      .find({
        status: { $in: ['pending', 'declined', 'cancelled'] },
        $or: [
          { inviterId: id },
          {
            recipientPhone: actor.phone,
            status: 'pending',
            expiresAt: { $gt: new Date() },
          },
        ],
      })
      .sort({ updatedAt: -1 })
      .lean();
    const members = await this.members
      .find({
        _id: {
          $in: links
            .filter((link) => link.inviterId !== id)
            .map((link) => link.inviterId),
        },
        isActive: true,
      })
      .select('_id fullName')
      .lean();
    const names = new Map(
      members.map((member) => [String(member._id), member.fullName]),
    );
    return links
      .filter((link) => link.inviterId === id || names.has(link.inviterId))
      .map((link) => this.view(link, id, names.get(link.inviterId)));
  }
  async invite(id: string, input: InviteFamilyDto) {
    const actor = await this.actor(id);
    const phone = normalizePhone(input.phone);
    if (!phone)
      throw new BadRequestException('Enter a valid Nepal mobile number');
    if (phone === actor.phone)
      throw new BadRequestException('You cannot invite yourself');
    const phonePair = [actor.phone, phone].sort().join(':');
    let link = await this.links.findOne({ phonePair });
    if (link?.status === 'accepted')
      throw new ConflictException('You are already connected');
    if (link?.status === 'pending' && link.expiresAt > new Date()) {
      if (link.inviterId !== id)
        throw new ConflictException(
          'An incoming invitation is already waiting for your response',
        );
      return this.resend(id, link.invitationId);
    }
    const values = {
      inviterId: id,
      recipientPhone: phone,
      invitationId: randomUUID(),
      inviterLabel: input.relationship ?? '',
      recipientLabel: '',
      status: 'pending',
      expiresAt: new Date(Date.now() + 7 * 86400_000),
      delivery: 'pending',
    };
    try {
      if (link) {
        link = await this.links.findOneAndUpdate(
          {
            _id: link._id,
            invitationId: link.invitationId,
            status: link.status,
            ...(link.status === 'pending'
              ? { expiresAt: { $lte: new Date() } }
              : {}),
          },
          {
            $set: values,
            $unset: { recipientId: 1, memberPair: 1, sendAttempt: 1 },
          },
          { returnDocument: 'after' },
        );
        if (!link)
          throw new ConflictException(
            'Invitation changed. Refresh and try again',
          );
      } else link = await this.links.create({ phonePair, ...values });
    } catch (error) {
      if ((error as { code?: number }).code === 11000)
        throw new ConflictException(
          'Invitation changed. Refresh and try again',
        );
      throw error;
    }
    return this.resend(id, link.invitationId);
  }
  private async increment(key: string, maximum: number) {
    const day = Math.floor(Date.now() / 86400_000);
    const _id = `${day}:${key}`;
    // Seed once, then conditionally increment. Failed sends still consume the budget.
    try {
      await this.limits.updateOne(
        { _id },
        {
          $setOnInsert: {
            count: 0,
            deleteAfter: new Date((day + 2) * 86400_000),
          },
        },
        { upsert: true },
      );
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
    const reserved = await this.limits.findOneAndUpdate(
      { _id, count: { $lt: maximum } },
      { $inc: { count: 1 } },
    );
    if (!reserved)
      throw new HttpException(
        'Invitation SMS limit reached. Try again later',
        429,
      );
  }
  async resend(id: string, invitationId: string) {
    await this.actor(id);
    const attempt = randomUUID();
    const now = new Date();
    const link = await this.links.findOneAndUpdate(
      {
        invitationId,
        inviterId: id,
        status: 'pending',
        expiresAt: { $gt: now },
        resendAfter: { $lte: now },
      },
      {
        $set: {
          resendAfter: new Date(Date.now() + 60_000),
          sendAttempt: attempt,
          delivery: 'pending',
        },
      },
      { returnDocument: 'after' },
    );
    if (!link) {
      const existing = await this.links.findOne({
        invitationId,
        inviterId: id,
        status: 'pending',
        expiresAt: { $gt: now },
      });
      if (existing)
        throw new HttpException('Wait before resending this invitation', 429);
      throw new NotFoundException('Pending invitation not found');
    }
    let delivery: 'queued' | 'failed' = 'failed';
    try {
      await this.increment(`pair:${id}:${link.recipientPhone}`, 5);
      await this.increment(`sender:${id}`, 20);
      await this.increment(`recipient:${link.recipientPhone}`, 10);
      const url = this.inviteBaseUrl();
      url.searchParams.set('invitation', invitationId);
      await this.sms.send(
        link.recipientPhone,
        `You have a MayaHealth family invitation. Sign in or create your own account to review it: ${url.toString()} Connecting shares no health data.`,
        'family_invite',
      );
      delivery = 'queued';
    } catch (error) {
      this.logger.warn({
        event: 'family_invite_send',
        outcome: 'failed',
        phone: maskPhone(link.recipientPhone),
      });
      await this.links.updateOne(
        { invitationId, sendAttempt: attempt, status: 'pending' },
        { $set: { delivery } },
      );
      if (error instanceof HttpException && error.getStatus() === 429)
        throw error;
      return this.view({ ...link.toObject(), delivery }, id);
    }
    await this.links.updateOne(
      { invitationId, sendAttempt: attempt, status: 'pending' },
      { $set: { delivery } },
    );
    return this.view({ ...link.toObject(), delivery }, id);
  }
  async accept(id: string, invitationId: string, relationship = '') {
    const actor = await this.actor(id);
    // Bind identity and consent in the same atomic operation as the state transition.
    const pending = await this.links.findOne({
      invitationId,
      recipientPhone: actor.phone,
      status: 'pending',
      expiresAt: { $gt: new Date() },
    });
    if (
      !pending ||
      !(await this.members.exists({
        _id: pending.inviterId,
        isActive: true,
        primaryMemberId: { $exists: false },
      }))
    )
      throw new NotFoundException('Pending invitation not found');
    const link = await this.links.findOneAndUpdate(
      {
        invitationId,
        recipientPhone: actor.phone,
        status: 'pending',
        expiresAt: { $gt: new Date() },
      },
      {
        $set: {
          status: 'accepted',
          recipientId: id,
          recipientLabel: relationship,
          memberPair: [id, pending.inviterId].sort().join(':'),
        },
      },
      { returnDocument: 'after' },
    );
    if (!link) throw new NotFoundException('Pending invitation not found');
    return { success: true };
  }
  async decline(id: string, invitationId: string) {
    const actor = await this.actor(id);
    const result = await this.links.updateOne(
      {
        invitationId,
        recipientPhone: actor.phone,
        status: 'pending',
        expiresAt: { $gt: new Date() },
      },
      { $set: { status: 'declined' } },
    );
    if (!result.modifiedCount)
      throw new NotFoundException('Pending invitation not found');
    return { success: true };
  }
  async cancel(id: string, invitationId: string) {
    const result = await this.links.updateOne(
      { invitationId, inviterId: id, status: 'pending' },
      { $set: { status: 'cancelled' } },
    );
    if (!result.modifiedCount)
      throw new NotFoundException('Pending invitation not found');
    return { success: true };
  }
  async updateLink(
    id: string,
    connectionId: string,
    relationship = '',
    unlink = false,
  ) {
    const update = { status: 'unlinked' };
    // Separate participant predicates prevent writing the other person's private label.
    const changed = await this.links.updateOne(
      { invitationId: connectionId, status: 'accepted', inviterId: id },
      { $set: unlink ? update : { inviterLabel: relationship } },
    );
    if (!changed.matchedCount) {
      const other = await this.links.updateOne(
        { invitationId: connectionId, status: 'accepted', recipientId: id },
        { $set: unlink ? update : { recipientLabel: relationship } },
      );
      if (!other.matchedCount)
        throw new NotFoundException('Connection not found');
    }
    return { success: true };
  }
}
