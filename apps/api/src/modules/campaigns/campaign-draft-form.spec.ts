import type {
  CampaignDraftForm,
  CampaignStep,
} from '@mayahealth/types/campaign';
import { CampaignsService } from './campaigns.service.js';

const id = 'aaaaaaaaaaaaaaaaaaaaaaaa';

function setup() {
  let stored: Record<string, unknown> | undefined;
  const query = () => ({
    select: () => query(),
    sort: () => query(),
    lean: async () => stored,
  });
  const campaigns = {
    db: { collection: () => ({ find: () => ({ toArray: async () => [] }) }) },
    create: async (row: object) => (stored = { _id: id, ...row }),
    find: () => ({
      select: () => ({ sort: () => ({ lean: async () => [stored] }) }),
    }),
    findById: query,
    findOneAndUpdate: (
      filter: { version: number },
      update: {
        $set: object;
        $unset: Record<string, number>;
      },
    ) => {
      if (stored?.version === filter.version) {
        stored = { ...stored, ...update.$set, version: filter.version + 1 };
        for (const key of Object.keys(update.$unset ?? {})) delete stored[key];
      }
      return query();
    },
  };
  const members = {
    find: () => ({ select: () => ({ lean: async () => [] }) }),
  };
  const organizations = { countDocuments: async () => 0 };
  return new CampaignsService(
    campaigns as never,
    members as never,
    organizations as never,
    {} as never,
  );
}

const details = {
  titleen: ['Campaign'],
  titlene: ['अभियान'],
  termsen: ['Terms'],
  termsne: ['सर्तहरू'],
};
const schedule = {
  displayfrom: ['2026-12-18'],
  displaythrough: ['2026-12-19'],
  earningfrom: ['2026-12-18'],
  earningthrough: ['2026-12-19'],
};
function form(
  step: CampaignStep,
  values: CampaignDraftForm['values'],
): CampaignDraftForm {
  return {
    step,
    values,
    kind: 'grant',
    customAudience: false,
    bandKeys: ['0'],
    voucherIds: [],
  };
}

describe('campaign form drafts', () => {
  it('saves incomplete entries, checks earlier pages, and resumes with the exact saved values', async () => {
    const service = setup();
    await expect(
      service.save(
        undefined,
        'staff',
        undefined,
        undefined,
        form('schedule', {}),
      ),
    ).rejects.toThrow();
    const partial = form('details', { titleen: ['  Unfinished title  '] });
    const created = await service.save(
      undefined,
      'staff',
      undefined,
      undefined,
      partial,
    );
    const [listed] = await service.list();
    expect(listed).toMatchObject({
      id: created.id,
      status: 'draft',
      draftForm: partial,
    });

    const scheduleDraft = form('schedule', {
      ...details,
      displayfrom: ['2026-12-18'],
    });
    const saved = await service.save(
      undefined,
      'staff',
      id,
      created.version,
      scheduleDraft,
    );
    expect(saved.draftForm).toEqual(scheduleDraft);
    await expect(
      service.save(undefined, 'staff', id, saved.version, {
        ...scheduleDraft,
        step: 'audience',
      }),
    ).rejects.toThrow();
    await expect(service.preview(id, saved.version, 0, 0)).rejects.toThrow(
      'Complete the campaign form',
    );
    await expect(service.publish(id, saved.version, 'staff')).rejects.toThrow(
      'Complete the campaign form',
    );
  });

  it('checks audience and rewards before review and protects the current live revision', async () => {
    const service = setup();
    const values = {
      ...details,
      ...schedule,
      points: ['25'],
      grantLimit: ['1'],
      priority: ['0'],
    };
    const action = {
      vaction: ['voucher'],
      vactionCampaign: [id],
      vactionId: ['c5687ed4-c816-4c59-b045-edc4eda7d97a'],
      vactionfrom: ['2026-12-19'],
      vactionthrough: ['2026-12-18'],
    };
    await expect(
      service.save(
        undefined,
        'staff',
        undefined,
        undefined,
        form('reward', { ...values, ...action }),
      ),
    ).rejects.toThrow('Invalid campaign action filter');
    await expect(
      service.save(
        undefined,
        'staff',
        undefined,
        undefined,
        form('review', { ...values, points: [''] }),
      ),
    ).rejects.toThrow();

    const scheduled = await service.save(
      undefined,
      'staff',
      undefined,
      undefined,
      form('schedule', details),
    );
    const targeted = await service.save(
      undefined,
      'staff',
      id,
      scheduled.version,
      form('audience', { ...details, ...schedule }),
    );
    const rewarded = await service.save(
      undefined,
      'staff',
      id,
      targeted.version,
      form('reward', values),
    );
    const checked = await service.save(
      undefined,
      'staff',
      id,
      rewarded.version,
      form('review', values),
    );
    expect(checked.draftForm?.step).toBe('review');
    const published = await service.publish(id, checked.version, 'staff');
    expect(published).toMatchObject({
      status: 'published',
      revision: 1,
      hasDraft: false,
    });
    expect(published.draftForm).toBeUndefined();

    const edited = await service.save(
      undefined,
      'staff',
      id,
      published.version,
      form('details', {}),
    );
    expect(edited).toMatchObject({
      status: 'published',
      revision: 1,
      hasDraft: true,
    });
    expect(edited.liveSchedule).toEqual(published.liveSchedule);
    await expect(service.publish(id, edited.version, 'staff')).rejects.toThrow(
      'Complete the campaign form',
    );
  });
});
