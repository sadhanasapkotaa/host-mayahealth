import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { Module, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import mongoose, { type Model } from 'mongoose';
import { configureApp } from '../../app.setup.js';
import { FamilyService } from './family.service.js';
import { FamilyLinkSchema, FamilySendLimitSchema } from './family.schema.js';
import { FamilyController } from './family.controller.js';
import { MemberSchema } from './member.schema.js';
import { EnrollmentVerificationService } from './enrollment-verification.service.js';
import { MembersController } from './members.controller.js';
import { MembersService } from './members.service.js';
import { JwtStrategy } from '../auth/strategies/jwt.strategy.js';
import { StaffJwtStrategy } from '../staff/staff-jwt.strategy.js';
import { RefreshTokenService } from '../auth/refresh-token.service.js';
import { AuthService } from '../auth/auth.service.js';
import { HealthController } from '../health/health.controller.js';
import { HealthService } from '../health/health.service.js';
import { MedicineSchema } from '../health/medicine.schema.js';
import { MedicalRecordSchema } from '../health/medical-record.schema.js';
import { AllergySchema } from '../health/allergy.schema.js';
import { SupportTicketSchema } from '../health/support-ticket.schema.js';
import { PurchaseSchema } from '../health/purchase.schema.js';
import { RewardsService } from '../rewards/rewards.service.js';
import { RewardSchema } from '../rewards/reward.schema.js';
import { VitalsService } from './vitals.service.js';
import { VisitService } from '../health/visit.service.js';
import { MedicationOcrService } from '../health/medication-ocr.service.js';
import { DeliveryController } from '../health/delivery.controller.js';
import { DeliveryService } from '../health/delivery.service.js';
import {
  DeliveryBookSchema,
  DeliveryOrderSchema,
} from '../health/delivery.schema.js';

// Uses only a uniquely named synthetic database on the local standalone server.
const local = process.env.LOCAL_FAMILY_TEST === '1' ? describe : describe.skip;
local(
  'family lifecycle and private customer data on standalone MongoDB',
  () => {
    const db = mongoose.createConnection();
    const config = new ConfigService({
      JWT_SECRET: 'family-member-test',
      JWT_ACCESS_SECRET: 'family-staff-test',
      FAMILY_INVITE_WEB_URL: 'http://localhost:3000/family-invite',
    });
    const jwt = new JwtService({ secret: 'family-member-test' });
    const sms = {
      send: jest
        .fn<(...args: any[]) => Promise<void>>()
        .mockResolvedValue(undefined),
    };
    let links: Model<any>,
      limits: Model<any>,
      members: Model<any>,
      records: Model<any>,
      medicines: Model<any>,
      allergies: Model<any>,
      tickets: Model<any>,
      purchases: Model<any>,
      rewards: Model<any>,
      books: Model<any>,
      orders: Model<any>;
    let service: FamilyService, app: INestApplication, url: string;
    let a: any, b: any, c: any;
    const token = (member: any) =>
      jwt.sign({
        sub: String(member._id),
        mayaId: member.mayaId,
        sessionId: 'synthetic',
      });
    async function request(
      path: string,
      member?: any,
      method = 'GET',
      body?: unknown,
    ) {
      return fetch(`${url}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(member ? { Authorization: `Bearer ${token(member)}` } : {}),
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
    }
    const id = (member: any) => String(member._id);
    const invite = () =>
      service.invite(id(a), {
        phone: b.phone_number,
        relationship: 'My sibling',
      });
    async function readyToResend(invitationId: string) {
      await links.updateOne(
        { invitationId },
        { $set: { resendAfter: new Date(0) } },
      );
    }
    beforeAll(async () => {
      await db.openUri('mongodb://127.0.0.1:27017', {
        dbName: `family_synthetic_${Date.now()}`,
        serverSelectionTimeoutMS: 3000,
      });
      links = db.model('FamilyLink', FamilyLinkSchema);
      limits = db.model('FamilySendLimit', FamilySendLimitSchema);
      members = db.model('Member', MemberSchema);
      records = db.model('MedicalRecord', MedicalRecordSchema);
      medicines = db.model('Medicine', MedicineSchema);
      allergies = db.model('Allergy', AllergySchema);
      tickets = db.model('SupportTicket', SupportTicketSchema);
      purchases = db.model('Purchase', PurchaseSchema);
      rewards = db.model('Reward', RewardSchema);
      books = db.model('DeliveryBook', DeliveryBookSchema);
      orders = db.model('DeliveryOrder', DeliveryOrderSchema);
      await Promise.all(Object.values(db.models).map((model) => model.init()));
      service = new FamilyService(links, limits, members, sms as never, config);
      const rewardService = new RewardsService(rewards);
      const membersService = new MembersService(
        {} as never,
        members,
        rewardService,
        service,
      );
      const health = new HealthService(
        {} as never,
        records,
        medicines,
        allergies,
        tickets,
        members,
        rewardService,
        membersService,
        purchases,
      );
      @Module({
        controllers: [
          FamilyController,
          MembersController,
          HealthController,
          DeliveryController,
        ],
        providers: [
          JwtStrategy,
          StaffJwtStrategy,
          { provide: ConfigService, useValue: config },
          { provide: getModelToken('Member'), useValue: members },
          {
            provide: getModelToken('Staff'),
            useValue: { exists: async () => true },
          },
          {
            provide: RefreshTokenService,
            useValue: { validateSession: async () => {} },
          },
          { provide: FamilyService, useValue: service },
          { provide: MembersService, useValue: membersService },
          { provide: EnrollmentVerificationService, useValue: {} },
          { provide: HealthService, useValue: health },
          { provide: VitalsService, useValue: new VitalsService(members) },
          { provide: VisitService, useValue: {} },
          { provide: MedicationOcrService, useValue: {} },
          {
            provide: DeliveryService,
            useValue: new DeliveryService(books, orders),
          },
        ],
      })
      class TestModule {}
      app = await NestFactory.create(TestModule, { logger: false });
      configureApp(app);
      await app.listen(0, '127.0.0.1');
      url = await app.getUrl();
    }, 20_000);
    beforeEach(async () => {
      await Promise.all(
        Object.values(db.models).map((model) => model.deleteMany({})),
      );
      sms.send.mockReset().mockResolvedValue(undefined);
      [a, b, c] = await members.create([
        {
          fullName: 'Alice',
          mayaId: 'MAYA-A',
          phone_number: '9812345678',
          phoneVerified: true,
          isActive: true,
          email: 'alice@example.com',
          currentVitals: { pulse: 70 },
        },
        {
          fullName: 'Bob',
          mayaId: 'MAYA-B',
          phone_number: '9812345679',
          phoneVerified: true,
          isActive: true,
          email: 'bob@example.com',
          currentVitals: { pulse: 90 },
        },
        {
          fullName: 'Carol',
          mayaId: 'MAYA-C',
          phone_number: '9812345680',
          phoneVerified: true,
          isActive: true,
        },
      ]);
    });
    afterAll(async () => {
      if (app) await app.close();
      if (db.readyState === 1) await db.dropDatabase();
      await db.close();
    });
    it('sends SMS without creating or exposing an account; recipient explicitly accepts', async () => {
      const invitation = await invite();
      expect(await members.countDocuments()).toBe(3);
      expect(invitation).not.toHaveProperty('fullName');
      expect(invitation).not.toHaveProperty('phone');
      expect(sms.send).toHaveBeenCalledWith(
        b.phone_number,
        expect.stringContaining(`/family-invite?invitation=${invitation._id}`),
        'family_invite',
      );
      expect(await service.getFamily(id(a))).toEqual([]);
      const inbox = await request('/members/family/invitations', b);
      expect(inbox.headers.get('Cache-Control')).toBe('private, no-store');
      const incoming = await inbox.json();
      expect(incoming[0]).toMatchObject({
        fullName: 'Alice',
        direction: 'incoming',
      });
      expect(incoming[0]).not.toHaveProperty('relationship');
      expect(
        (
          await request(
            `/members/family/invitations/${invitation._id}/accept`,
            b,
            'POST',
            { relationship: 'My brother' },
          )
        ).status,
      ).toBe(201);
      expect(await service.getFamily(id(a))).toEqual([
        { _id: invitation._id, fullName: 'Bob', relationship: 'My sibling' },
      ]);
      expect(await service.getFamily(id(b))).toEqual([
        { _id: invitation._id, fullName: 'Alice', relationship: 'My brother' },
      ]);
    });
    it('invites a nonexistent identity, then normal registration produces an independent account', async () => {
      const phone = '9812345681';
      const invitation = await service.invite(id(a), { phone });
      expect(await members.countDocuments()).toBe(3);
      const auth = new AuthService(
        members,
        jwt,
        {
          revokeAllForMember: async () => {},
          create: async () => ({ sessionId: 's', token: 'r' }),
        } as never,
        { evaluateProfile: async () => {} } as never,
      );
      const session = await auth.authenticateOtp({
        phone,
        purpose: 'register',
        fullName: 'New user',
        verifiedVia: 'sms',
      });
      const newMember = await members.findOne({ phone_number: phone });
      expect(newMember.primaryMemberId).toBeUndefined();
      expect(newMember.isActive).toBe(true);
      expect(session.member.fullName).toBe('New user');
      await service.accept(id(newMember), invitation._id);
      expect((await service.getFamily(id(a)))[0].fullName).toBe('New user');
    });
    it('rejects wrong-phone acceptance, unrelated access and unauthenticated requests', async () => {
      const invitation = await invite();
      for (const action of ['accept', 'decline', 'cancel', 'resend'])
        expect(
          (
            await request(
              `/members/family/invitations/${invitation._id}/${action}`,
              c,
              'POST',
              {},
            )
          ).status,
        ).toBe(404);
      expect((await request('/members/family/invitations')).status).toBe(401);
      expect(await service.invitations(id(c))).toEqual([]);
    });
    it('rejects self-invites and prevents duplicate or reciprocal invitations', async () => {
      await expect(
        service.invite(id(a), { phone: a.phone_number }),
      ).rejects.toThrow();
      const outcomes = await Promise.allSettled([
        invite(),
        invite(),
        service.invite(id(b), { phone: a.phone_number }),
      ]);
      expect(outcomes.some((result) => result.status === 'fulfilled')).toBe(
        true,
      );
      expect(await links.countDocuments()).toBe(1);
      expect(sms.send).toHaveBeenCalledTimes(1);
    });
    it('serializes concurrent acceptance and never creates duplicate connections', async () => {
      const invitation = await invite();
      const results = await Promise.allSettled([
        service.accept(id(b), invitation._id),
        service.accept(id(b), invitation._id),
      ]);
      expect(
        results.filter((result) => result.status === 'fulfilled'),
      ).toHaveLength(1);
      expect(await links.countDocuments({ status: 'accepted' })).toBe(1);
      await expect(invite()).rejects.toThrow('already connected');
    });
    it.each(['cancel', 'decline'] as const)(
      'serializes acceptance racing with %s',
      async (action) => {
        const invitation = await invite();
        const results = await Promise.allSettled([
          service.accept(id(b), invitation._id),
          service[action](id(action === 'cancel' ? a : b), invitation._id),
        ]);
        expect(
          results.filter((result) => result.status === 'fulfilled'),
        ).toHaveLength(1);
        const state = await links.findOne({ invitationId: invitation._id });
        expect([
          'accepted',
          action === 'cancel' ? 'cancelled' : 'declined',
        ]).toContain(state.status);
      },
    );
    it('expires invitations and rejects old links after a new invitation', async () => {
      const old = await invite();
      await links.updateOne(
        { invitationId: old._id },
        { $set: { expiresAt: new Date(0) } },
      );
      await expect(service.accept(id(b), old._id)).rejects.toThrow();
      expect((await service.invitations(id(a)))[0].status).toBe('expired');
      await readyToResend(old._id);
      const next = await invite();
      expect(next._id).not.toBe(old._id);
      await expect(service.accept(id(b), old._id)).rejects.toThrow();
      await service.accept(id(b), next._id);
    });
    it('keeps labels private, allows either party to unlink and rejects stale connection actions', async () => {
      const invitation = await invite();
      await service.accept(id(b), invitation._id, 'Secret Bob label');
      await service.updateLink(id(a), invitation._id, 'Updated Alice label');
      expect((await service.getFamily(id(b)))[0].relationship).toBe(
        'Secret Bob label',
      );
      await expect(
        service.updateLink(id(c), invitation._id, '', true),
      ).rejects.toThrow();
      await service.updateLink(id(b), invitation._id, '', true);
      expect(await service.getFamily(id(a))).toEqual([]);
      expect(await service.getFamily(id(b))).toEqual([]);
      await readyToResend(invitation._id);
      const next = await invite();
      await service.accept(id(b), next._id);
      await expect(
        service.updateLink(id(a), invitation._id, '', true),
      ).rejects.toThrow();
      expect(await service.getFamily(id(a))).toHaveLength(1);
    });
    it('does not expose another person’s connections or grant transitive membership', async () => {
      const ab = await invite();
      await service.accept(id(b), ab._id);
      const bc = await service.invite(id(b), { phone: c.phone_number });
      await service.accept(id(c), bc._id);
      expect(
        (await service.getFamily(id(a))).map((member) => member.fullName),
      ).toEqual(['Bob']);
      expect(
        (await service.getFamily(id(c))).map((member) => member.fullName),
      ).toEqual(['Bob']);
    });
    it('preserves the pending invitation on SMS failure and never retries automatically', async () => {
      sms.send.mockRejectedValue(new Error('Synthetic provider failure'));
      const invitation = await invite();
      expect(invitation.delivery).toBe('failed');
      expect((await service.invitations(id(b)))[0].status).toBe('pending');
      expect(sms.send).toHaveBeenCalledTimes(1);
      await expect(service.resend(id(a), invitation._id)).rejects.toThrow(
        'Wait',
      );
    });
    it('enforces the cooldown across cancellation/reinvitation and atomic pair send limits', async () => {
      const first = await invite();
      await service.cancel(id(a), first._id);
      await expect(invite()).rejects.toThrow('Wait');
      const current = await links.findOne({ inviterId: id(a) });
      for (let i = 0; i < 4; i++) {
        await readyToResend(current.invitationId);
        await service.resend(id(a), current.invitationId);
      }
      await readyToResend(current.invitationId);
      await expect(service.resend(id(a), current.invitationId)).rejects.toThrow(
        'limit reached',
      );
      expect(sms.send).toHaveBeenCalledTimes(5);
    });
    it.each(['sender', 'recipient'] as const)(
      'enforces the %s daily budget without provider calls',
      async (kind) => {
        const day = Math.floor(Date.now() / 86400_000);
        const key = kind === 'sender' ? id(a) : b.phone_number;
        await limits.create({
          _id: `${day}:${kind}:${key}`,
          count: kind === 'sender' ? 20 : 10,
          deleteAfter: new Date(Date.now() + 86400_000),
        });
        await expect(invite()).rejects.toThrow('limit reached');
        expect(sms.send).not.toHaveBeenCalled();
      },
    );
    it('does not activate, attach or modify legacy profiles with matching contact details', async () => {
      const legacy = await members.create({
        mayaId: 'LEGACY',
        fullName: 'Legacy',
        primaryMemberId: id(a),
        phone: b.phone_number,
        isActive: false,
      });
      const invitation = await invite();
      await service.accept(id(b), invitation._id);
      expect((await members.findById(legacy._id)).isActive).toBe(false);
      expect((await service.getFamily(id(a)))[0].fullName).toBe('Bob');
      expect(
        (
          await request('/members/family', a, 'POST', {
            fullName: 'Child',
            relationship: 'Son',
          })
        ).status,
      ).toBe(410);
    });
    it('rejects client-supplied ownership and permission fields at the HTTP boundary', async () => {
      expect(
        (
          await request('/members/family/invitations', a, 'POST', {
            phone: b.phone_number,
            inviterId: id(c),
            permissions: ['records'],
          })
        ).status,
      ).toBe(400);
      expect(await links.countDocuments()).toBe(0);
    });
    it.each(['Alice', 'Bob'])(
      'enforces the same ownership boundaries for %s',
      async (name) => {
        const viewer = name === 'Alice' ? a : b;
        const other = name === 'Alice' ? b : a;
        const ownMedicine = await medicines.create({
          memberId: viewer._id,
          name: `${name} medicine`,
        });
        const privateMedicine = await medicines.create({
          memberId: other._id,
          name: 'Other private medicine',
        });
        await records.create({
          memberId: viewer._id,
          title: `${name} report`,
          recordDate: new Date(),
        });
        await records.create({
          memberId: other._id,
          title: 'Other private report',
          recordDate: new Date(),
        });
        const invitation = await invite();
        for (const state of ['pending', 'accepted', 'unlinked']) {
          if (state === 'accepted') await service.accept(id(b), invitation._id);
          if (state === 'unlinked')
            await service.updateLink(id(a), invitation._id, '', true);
          const ownRecords = await (
            await request(`/health/records?memberId=${id(other)}`, viewer)
          ).json();
          expect(ownRecords.map((record: any) => record.title)).toEqual([
            `${name} report`,
          ]);
          const ownMedicines = await (
            await request('/health/medications', viewer)
          ).json();
          expect(ownMedicines.map((medicine: any) => medicine._id)).toEqual([
            String(ownMedicine._id),
          ]);
          expect(
            (
              await request(
                `/health/medications/${privateMedicine._id}`,
                viewer,
                'PATCH',
                { name: 'Stolen' },
              )
            ).status,
          ).toBe(404);
          expect(
            (
              await request(
                `/health/medications/${privateMedicine._id}`,
                viewer,
                'DELETE',
              )
            ).status,
          ).toBe(404);
          expect(
            (
              await request('/members/me', viewer, 'PATCH', {
                fullName: 'Stolen',
                memberId: id(other),
              })
            ).status,
          ).toBe(400);
          expect((await members.findById(other._id)).fullName).toBe(
            other.fullName,
          );
          expect(
            (
              await request(
                `/health/members/${id(other)}/vitals`,
                viewer,
                'PATCH',
                { pulse: 10 },
              )
            ).status,
          ).toBe(401);
          const profile = await (await request('/members/me', viewer)).json();
          expect(profile.fullName).toBe(name);
          if (state === 'accepted') {
            const family = await (
              await request('/members/family', viewer)
            ).json();
            expect(Object.keys(family[0]).sort()).toEqual([
              '_id',
              'fullName',
              'relationship',
            ]);
          }
        }
      },
    );
    it('keeps private data segregated before acceptance, while connected and after unlinking', async () => {
      await records.create({
        memberId: b._id,
        title: 'Bob private report',
        type: 'health-check',
        notes: 'Bob secret',
        recordDate: new Date(),
      });
      await records.create({
        memberId: id(b),
        title: 'Bob legacy report',
        type: 'health-check',
        recordDate: new Date(0),
      });
      const med = await medicines.create({
        memberId: b._id,
        name: 'Bob private medicine',
      });
      await tickets.create({
        memberId: id(b),
        subject: 'Bob private ticket',
        message: 'Bob secret',
        category: 'other',
      });
      await rewards.create({
        memberId: id(b),
        type: 'pharmacyPurchase',
        title: 'Bob private reward',
        referenceId: 'bob-reward',
        points: 100,
      });
      const address = {
        label: 'Home',
        recipient: 'Bob',
        phone: b.phone_number,
        street: 'Bob private street',
        city: 'Kathmandu',
      };
      const book = await books.create({
        memberId: id(b),
        addresses: [address],
      });
      await orders.create({
        memberId: id(b),
        pharmacyId: 'p',
        pharmacyName: 'Private pharmacy',
        items: [{ name: 'Bob private purchase', quantity: 1 }],
        address,
      });
      const invitation = await invite();
      for (const state of ['pending', 'accepted', 'unlinked']) {
        if (state === 'accepted') await service.accept(id(b), invitation._id);
        if (state === 'unlinked')
          await service.updateLink(id(b), invitation._id, '', true);
        for (const path of [
          '/health/records',
          '/health/medications',
          '/health/support/tickets',
          '/delivery/orders',
        ]) {
          const response = await request(`${path}?memberId=${id(b)}`, a);
          expect(response.status).toBe(200);
          expect(await response.json()).toEqual([]);
        }
        const overview = await (await request('/health/overview', a)).json();
        expect(overview.records).toBe(0);
        expect(overview.medications).toEqual([]);
        expect(overview.rewardPoints).toBe(0);
        expect(
          (await (await request('/health/rewards', a)).json()).available,
        ).toBe(0);
        expect((await (await request('/health/vitals', a)).json()).pulse).toBe(
          70,
        );
        const profile = await (await request('/members/me', a)).json();
        expect(profile.fullName).toBe('Alice');
        expect(
          (await (await request('/delivery/addresses', a)).json()).addresses,
        ).toEqual([]);
        expect(
          (
            await request(`/health/medications/${med._id}`, a, 'PATCH', {
              name: 'Stolen',
              memberId: id(a),
            })
          ).status,
        ).toBe(404);
        expect(
          (await request(`/health/medications/${med._id}`, a, 'DELETE')).status,
        ).toBe(404);
        expect(
          (
            await request(
              `/delivery/addresses/${book.addresses[0]._id}`,
              a,
              'PATCH',
              address,
            )
          ).status,
        ).toBe(404);
        expect(
          (
            await request(
              `/delivery/addresses/${book.addresses[0]._id}`,
              a,
              'DELETE',
            )
          ).status,
        ).toBe(404);
        for (const path of [
          `/health/members/${id(b)}/vitals`,
          `/health/members/${id(b)}/recent-health-check`,
          `/delivery/staff/members/${id(b)}/addresses`,
          '/delivery/staff/orders',
        ])
          expect((await request(path, a)).status).toBe(401);
        // Customer writes ignore forged owners, and never modify Bob's existing data.
        const response = await request('/health/records', a, 'POST', {
          title: 'Alice own report',
          memberId: id(b),
        });
        expect(response.status).toBe(201);
        const created = await response.json();
        expect(String(created.memberId)).toBe(id(a));
        expect(
          (await (await request('/health/records', a)).json())[0].title,
        ).toBe('Alice own report');
        expect(await records.countDocuments({ memberId: a._id })).toBe(1);
        await records.deleteMany({ memberId: a._id });
        expect((await medicines.findById(med._id)).name).toBe(
          'Bob private medicine',
        );
      }
      expect(
        (await (await request('/health/records', b)).json())[0].title,
      ).toBe('Bob private report');
      expect(
        (await (await request('/delivery/orders', b)).json())[0].items[0].name,
      ).toBe('Bob private purchase');
    });
  },
);
