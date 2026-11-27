import {
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { Model, Types } from 'mongoose';

import { Member, type MemberDocument } from './member.schema.js';
import { memberProfile } from './member-profile.js';

/** How long a scanned/shared card link keeps working. */
const CARD_LINK_TTL_SECONDS = 15 * 60;

/**
 * Short-lived, signed links that open a member's health card in a browser.
 *
 * The QR code in the member app encodes one of these URLs instead of raw
 * member data. The link carries only the member id and an expiry, signed with
 * a key derived from JWT_SECRET, so it can't be guessed or edited, and a
 * photographed QR code stops working after CARD_LINK_TTL_SECONDS. The card
 * shows a limited set of fields; contact details and address are never
 * included.
 */
@Injectable()
export class MemberCardService {
  constructor(
    private readonly config: ConfigService,
    @InjectModel(Member.name)
    private readonly members: Model<MemberDocument>,
  ) {}

  private key() {
    // Derived, so a card link can never be replayed as a login token.
    return createHmac(
      'sha256',
      this.config.getOrThrow<string>('JWT_SECRET'),
    )
      .update('member-card-link-v1')
      .digest();
  }

  private sign(body: string) {
    return createHmac('sha256', this.key()).update(body).digest('base64url');
  }

  private baseUrl() {
    const production = this.config.get('NODE_ENV') === 'production';
    const value =
      this.config.get<string>('MEMBER_CARD_WEB_URL') ||
      (production ? '' : 'http://localhost:3000/card');
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new Error(
        'Set MEMBER_CARD_WEB_URL to the public member-card page, e.g. https://example.com/card',
      );
    }
    if (
      (url.protocol !== 'https:' && !(!production && url.protocol === 'http:')) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      throw new Error(
        'MEMBER_CARD_WEB_URL must be an absolute HTTPS URL without credentials, query or fragment',
      );
    }
    return url.toString().replace(/\/+$/, '');
  }

  createLink(memberId: string) {
    const expiresAt = new Date(Date.now() + CARD_LINK_TTL_SECONDS * 1000);
    const body = Buffer.from(
      JSON.stringify({ m: memberId, e: Math.floor(expiresAt.getTime() / 1000) }),
    ).toString('base64url');
    const token = `${body}.${this.sign(body)}`;
    return {
      url: `${this.baseUrl()}/${token}`,
      expiresAt: expiresAt.toISOString(),
    };
  }

  private verify(token: string): string {
    const [body, signature, ...extra] = token.split('.');
    if (!body || !signature || extra.length) throw new NotFoundException();
    const expected = Buffer.from(this.sign(body));
    const actual = Buffer.from(signature);
    if (
      expected.length !== actual.length ||
      !timingSafeEqual(expected, actual)
    ) {
      throw new NotFoundException();
    }
    let payload: { m?: unknown; e?: unknown };
    try {
      payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    } catch {
      throw new NotFoundException();
    }
    if (
      typeof payload.m !== 'string' ||
      !Types.ObjectId.isValid(payload.m) ||
      typeof payload.e !== 'number'
    ) {
      throw new NotFoundException();
    }
    if (payload.e * 1000 <= Date.now()) {
      throw new GoneException('This card link has expired');
    }
    return payload.m;
  }

  async getCard(token: string) {
    const memberId = this.verify(token);
    const member = await this.members.findById(memberId);
    if (!member || !member.isActive) throw new NotFoundException();
    const profile = memberProfile(member);
    // Allow-list: only what a care provider needs at a glance.
    return {
      fullName: profile.fullName,
      mayaId: profile.mayaId,
      age: profile.age ?? null,
      gender: profile.gender ?? null,
      bloodGroup: profile.bloodGroup ?? null,
      allergies: profile.allergies.map(({ type, value }) => ({ type, value })),
      allergiesConfirmed: profile.allergiesConfirmed,
    };
  }
}
