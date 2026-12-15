import { randomUUID } from 'node:crypto';
import mongoose, { Types } from 'mongoose';
import { CampaignsService } from '../campaigns/campaigns.service.js';
import { campaignSchema } from '../campaigns/campaign.schema.js';
import { Member, MemberSchema } from '../identity/member.schema.js';
import { membershipSchema, organizationSchema } from '../organizations/organization.schema.js';
import { RewardSchema } from '../rewards/reward.schema.js';
import { RewardsService } from '../rewards/rewards.service.js';
import { WalletService } from '../rewards/wallet.service.js';
import { Purchase, PurchaseSchema } from './purchase.schema.js';
import { PurchaseSettlementService } from './purchase-settlement.service.js';

const replica = process.env.POINTS_TEST_MONGODB_URI ? describe : describe.skip;
replica('voucher checkout', () => {
  const name = 'voucher_verification_' + randomUUID().replaceAll('-', '');
  const db = mongoose.createConnection();
  const members = db.model(Member.name, MemberSchema);
  const campaigns = db.model('Campaign', campaignSchema);
  const campaign = new CampaignsService(campaigns, members,
    db.model('Organization', organizationSchema),
    db.model('OrganizationMembership', membershipSchema));
  const awards = db.model('Reward', RewardSchema);
  const wallet = new (class extends WalletService {
    override get enabled() { return true; }
  })(awards);
  const purchases = db.model(Purchase.name, PurchaseSchema);
  const settle = new PurchaseSettlementService(purchases, new RewardsService(awards, wallet), wallet, campaign);

  beforeAll(async () => {
    await db.openUri(process.env.POINTS_TEST_MONGODB_URI!, { dbName: name, serverSelectionTimeoutMS: 5000 });
    await Promise.all([purchases.init(), awards.init(), wallet.onModuleInit(), campaign.onModuleInit()]);
  }, 15000);
  afterAll(async () => {
    try {
      if (db.db?.databaseName === name) await db.dropDatabase();
    } finally {
      await db.close();
    }
  });

  it('keeps quotes read only and commits at most one use at two tills', async () => {
    const member = new Types.ObjectId();
    const memberId = String(member);
    await members.collection.insertOne({ _id: member, isActive: true } as never);
    const audience = { organizations: [], members: [] };
    const window = { start: new Date(Date.now() - 60000), end: new Date(Date.now() + 60000) };
    const voucherId = randomUUID();
    await campaigns.collection.insertOne({
      _id: new Types.ObjectId(), version: 1, status: 'published', editedBy: 'staff',
      history: [], publishedVoucherCodes: ['FREE50'],
      live: {
        revision: 1, publishedAt: window.start, publishedBy: 'staff',
        display: window, earning: window, visibility: audience, eligibility: audience,
        input: { pharmacyIds: [], priority: 0, rule: { kind: 'voucher', earnRegularPoints: false,
          vouchers: [{ id: voucherId, code: 'FREE50', organizationScope: 'inherit',
            organizationIds: [], pharmacyIds: [], benefit: { kind: 'percent', percent: 50 } }],
        } },
      },
    } as never);
    const quote = await settle.quote(memberId, 'pharmacy', 10000, 10000, 'free50');
    expect(quote).toMatchObject({ voucherEligible: true, payablePaisa: 5000, points: 0 });
    const uses = db.db!.collection('voucher_redemptions');
    expect(await uses.countDocuments()).toBe(0);
    const ids = [String(new Types.ObjectId()), String(new Types.ObjectId())];
    const payload = { memberId, pharmacyId: 'pharmacy', staffId: 'staff', originalEligibleBill: 100,
      customerPaidAmount: 100, pointsEarned: 1 };
    const input = { voucherCode: 'FREE50', quoteFingerprint: quote.quoteFingerprint };
    const results = await Promise.allSettled(ids.map(id => settle.settle(id, payload, 0, 'staff', input)));
    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
    const winner = ids[results.findIndex(result => result.status === 'fulfilled')];
    expect(await settle.settle(winner, payload, 0, 'staff', input)).toMatchObject({
      customerPaidAmount: 50, pointsEarned: 0,
    });
    expect(await purchases.countDocuments()).toBe(1);
    expect(await uses.countDocuments()).toBe(1);
  });
});
