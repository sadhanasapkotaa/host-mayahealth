import { CampaignGrantsService } from './campaign-grants.service.js';

it('filters grant recipients by verified phone and rechecks verification before crediting', async () => {
  const checks: object[] = [];
  const audience = { members: [], organizations: [] };
  const live = {
    revision: 1,
    eligibility: audience,
    input: { rule: { kind: 'grant', points: 100, budgetPoints: 1000 } },
  };
  const campaigns = {
    findById: () => ({
      select: () => ({
        session: () => ({ lean: async () => ({ status: 'published', live }) }),
      }),
    }),
  };
  const members = {
    find: (filter: object) => {
      checks.push(filter);
      return {
        select: () => ({
          session: () => ({
            lean: () => ({ cursor: () => ({ eachAsync: async () => {} }) }),
          }),
        }),
      };
    },
    findOne: () => ({
      session: () => ({ lean: async () => ({ phoneVerified: false }) }),
    }),
  };
  const service = new CampaignGrantsService(
    campaigns as never,
    members as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );
  await service.preview('111111111111111111111111', 1);
  expect(checks).toEqual([expect.objectContaining({ phoneVerified: true })]);
  await expect(
    service['eligibility']({} as never, 'member', new Date(), {} as never),
  ).resolves.toBe('unverified-phone');
});
