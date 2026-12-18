// Postman v2.1 definitions shared by Newman and the hosted collection.
export const defaults = {
  campaign_base_url: 'http://127.0.0.1:3102',
  campaign_publisher: 'org-admin-a',
  campaign_other_admin: 'org-admin-b',
  campaign_pharmacist: 'org-pharmacist',
  campaign_staff_password: 'postman-demo-fixtures-only',
  campaign_test_otp: '428613',
  campaign_phase2_phone: '9800000011',
  campaign_phase3_phone: '9800000013',
  campaign_phase4_phone: '9800000012',
  campaign_phase5_phone: '9800000001',
  campaign_outsider_phone: '9800000014',
};

const folders = [];
let folder;
let phase;
const env = (key) => 'p' + phase + '_' + key;
const ref = (key) => '{{' + env(key) + '}}';
const get = (key) => 'pm.environment.get(' + JSON.stringify(env(key)) + ')';
const save = (key, expression) =>
  'pm.environment.set(' + JSON.stringify(env(key)) + ', ' + expression + ');';
const equal = (actual, expected) =>
  'pm.expect(' + actual + ').to.deep.equal(' + expected + ');';
const guid = (key) => save(key, "pm.variables.replaceIn('{{$guid}}')");
const json = (value) =>
  JSON.stringify(value, null, 2).replace(/"__(\{\{[^}]+\}\})__"/g, '$1');
const number = (key) => '__' + ref(key) + '__';
function request(
  name,
  method,
  path,
  role,
  status,
  body,
  checks = [],
  pre = [],
) {
  const url = '{{campaign_base_url}}' + path;
  const scripts = [
    'pm.test(' + JSON.stringify(name) + ', function () {',
    '  pm.response.to.have.status(' + status + ');',
    ...(checks.length ? ['  const data = pm.response.json();'] : []),
    ...checks.map((line) => '  ' + line),
    '});',
  ];
  const event = (listen, exec) => ({
    listen,
    script: { type: 'text/javascript', exec },
  });
  folder.item.push({
    name,
    event: [
      ...(pre.length ? [event('prerequest', pre)] : []),
      event('test', scripts),
    ],
    request: {
      method,
      url: {
        raw: url,
        host: ['{{campaign_base_url}}'],
        path: path.slice(1).split('/'),
      },
      auth: role
        ? {
            type: 'bearer',
            bearer: [
              { key: 'token', type: 'string', value: ref(role + '_jwt') },
            ],
          }
        : { type: 'noauth' },
      header: body ? [{ key: 'Content-Type', value: 'application/json' }] : [],
      ...(body
        ? {
            body: {
              mode: 'raw',
              raw: json(body),
              options: { raw: { language: 'json' } },
            },
          }
        : {}),
    },
  });
}
function staff(role, configuredId) {
  request(
    'Log in as ' + role,
    'POST',
    '/staff-auth/login',
    null,
    200,
    {
      staffId: '{{campaign_' + configuredId + '}}',
      password: '__{{campaign_password_json}}__',
    },
    [
      "pm.expect(data.accessToken).to.be.a('string').and.match(/^[\\w-]+\\.[\\w-]+\\.[\\w-]+$/);",
      equal(
        'data.staff.staffId',
        'pm.environment.get("campaign_' + configuredId + '")',
      ),
      save(role + '_jwt', 'data.accessToken'),
      save(role + '_pharmacy', 'data.staff.pharmacyId'),
      save(role + '_name', 'data.staff.fullName'),
    ],
    [
      "pm.variables.set('campaign_password_json', JSON.stringify(pm.environment.get('campaign_staff_password')));",
    ],
  );
}
function member(role, phoneVariable) {
  const body = {
    purpose: 'login',
    phoneNumber: '{{campaign_' + phoneVariable + '}}',
  };
  request(
    'Request ' + role + ' OTP',
    'POST',
    '/auth/otp/request',
    null,
    200,
    body,
    ['pm.expect(data.expiresIn).to.be.above(0);'],
  );
  request(
    'Verify ' + role + ' OTP and save identity',
    'POST',
    '/auth/otp/verify',
    null,
    200,
    { ...body, otp: '{{campaign_test_otp}}' },
    [
      'pm.expect(data.accessToken).to.match(/^[\\w-]+\\.[\\w-]+\\.[\\w-]+$/);',
      'pm.expect(data.member.memberId).to.match(/^[a-f\\d]{24}$/i);',
      save(role + '_jwt', 'data.accessToken'),
      save(role + '_id', 'data.member.memberId'),
      save(role + '_maya', 'data.member.mayaId'),
    ],
  );
}
function begin(p, name) {
  phase = p;
  folder = {
    name: 'Phase ' + p + ' - ' + name,
    description:
      'Run in order with Midas local. Login responses and generated fixture IDs are saved to phase-specific environment variables for the following requests.',
    item: [],
  };
  folders.push(folder);
  staff('publisher', 'publisher');
  member('member', 'phase' + p + '_phone');
}
const api = '/admin/campaigns';
const audience = () => ({ mayaIds: [ref('member_maya')], organizationIds: [] });
function input(rule, overrides = {}) {
  const window = { from: '2020-01-01', through: '2099-12-31' };
  return {
    title: { en: 'Postman campaign fixture', ne: 'परीक्षण अभियान' },
    terms: { en: 'Fixture terms', ne: 'परीक्षणका सर्त' },
    visibility: audience(),
    display: window,
    earning: window,
    priority: 200,
    pharmacyIds: [],
    rule,
    ...overrides,
  };
}
function state(key, status) {
  return [
    equal('data.status', JSON.stringify(status)),
    'pm.expect(data.id).to.match(/^[a-f\\d]{24}$/i);',
    "pm.expect(data.version).to.be.a('number');",
    save(key, 'data.id'),
    save(key + '_v', 'data.version'),
    save(key + '_r', 'data.revision'),
  ];
}
const action = (key, name) => api + '/' + ref(key) + '/' + name;
const version = (key) => ({ version: number(key + '_v') });
function activity(entry) {
  return [
    equal(`${entry}.actor.id`, 'pm.environment.get("campaign_publisher")'),
    equal(`${entry}.actor.name`, get('publisher_name')),
    `pm.expect(new Date(${entry}.at).toISOString()).to.equal(${entry}.at);`,
  ];
}
function draft(key, rule, overrides, pre) {
  request(
    'Create ' + key + ' draft',
    'POST',
    api,
    'publisher',
    201,
    { input: input(rule, overrides) },
    [...state(key, 'draft'), ...activity('data.activity.created'),
      'pm.expect(data.activity).to.not.have.property("published");'],
    pre,
  );
}
function publish(key, name = 'Publish ' + key) {
  request(
    name,
    'POST',
    action(key, 'publish'),
    'publisher',
    201,
    version(key),
    [...state(key, 'published'), ...activity('data.activity.published'),
      save(key + '_published_at', 'data.activity.published.at')],
  );
}
function pause(key) {
  request(
    'Pause ' + key,
    'POST',
    action(key, 'pause'),
    'publisher',
    201,
    version(key),
    [...state(key, 'paused'), ...activity('data.activity.paused'),
      equal('data.activity.published.at', get(key + '_published_at'))],
  );
}
function edit(key, rule, overrides, status = 'draft') {
  request(
    'Edit ' + key + ' draft to use ' + rule.kind,
    'POST',
    action(key, 'draft'),
    'publisher',
    201,
    { ...version(key), input: input(rule, overrides) },
    [...state(key, status), ...activity('data.activity.updated'),
      ...(status === 'published'
        ? [equal('data.activity.published.at', get(key + '_published_at'))]
        : [])],
  );
}
function preview(key, name, extra, checks) {
  request(
    name,
    'POST',
    action(key, 'preview'),
    'publisher',
    201,
    { ...version(key), eligiblePaisa: 20000, paidPaisa: 15000, ...extra },
    checks,
  );
}
function offers(name, key, visible, role = 'member', extra = []) {
  request(name, 'GET', '/members/me/offers', role, 200, null, [
    'const offer = data.find(row => row.id === ' + get(key) + ');',
    equal('Boolean(offer)', String(visible)),
    ...extra,
  ]);
}
const bands = {
  kind: 'bands',
  bands: [
    { minPaisa: 10000, maxPaisa: 15000, points: 12 },
    { minPaisa: 20000, maxPaisa: 25000, points: 15 },
  ],
};
const multiplier = { kind: 'multiplier', factor: 3 };

begin(2, 'Campaign authoring, audiences and offers');
staff('other_admin', 'other_admin');
member('outsider', 'outsider_phone');
for (const [role, code] of [
  [null, 401],
  ['member', 401],
  ['other_admin', 403],
]) {
  request(
    'Campaign directory denies ' + (role ?? 'anonymous'),
    'GET',
    api,
    role,
    code,
  );
}
request('Validate overlapping spend bands', 'POST', api, 'publisher', 400, {
  input: input({ kind: 'bands', bands: [bands.bands[0], bands.bands[0]] }),
});
request('Reject an unknown audience member', 'POST', api, 'publisher', 400, {
  input: input(multiplier, {
    visibility: { mayaIds: ['MAYA-POSTMAN-MISSING'], organizationIds: [] },
  }),
});
draft('offer', multiplier);
offers('Draft is hidden', 'offer', false);
preview('offer', 'Preview the member count and multiplier', {}, [
  equal('data.eligible', '1'),
  equal('data.visible', '1'),
  equal('data.samplePoints', '6'),
]);
edit('offer', bands);
request(
  'Stale editor cannot publish',
  'POST',
  action('offer', 'publish'),
  'publisher',
  409,
  { version: 1 },
);
for (const [spend, expected] of [
  [9999, 2],
  [10000, 12],
  [15000, 12],
  [15001, 2],
  [20000, 15],
  [25000, 15],
  [25001, 2],
]) {
  preview(
    'offer',
    'Preview bands at ' + spend + ' paisa',
    { paidPaisa: spend },
    [equal('data.samplePoints', String(expected))],
  );
}
publish('offer');
request(
  'Published campaign appears in directory',
  'GET',
  api,
  'publisher',
  200,
  null,
  [
    `const campaign = data.find(row => row.id === ${get('offer')});`,
    equal('campaign.revision', get('offer_r')),
    ...activity('campaign.activity.published'),
    equal('campaign.activity.published.at', get('offer_published_at')),
  ],
);
offers('Member sees published bands', 'offer', true, 'member', [
  equal('offer.rule.kind', "'bands'"),
]);
offers('Unselected member cannot see offer', 'offer', false, 'outsider');
request('Count campaign deliveries and unique members reached', 'GET', action('offer', 'analysis'), 'publisher', 200, null, [
  equal('data.membersReached', '1'),
  'pm.expect(data.offerDeliveries).to.be.at.least(1);',
]);
edit(
  'offer',
  { kind: 'band', minPaisa: 10000, maxPaisa: 15000, points: 8 },
  undefined,
  'published',
);
offers('Live offer retains its frozen revision', 'offer', true, 'member', [
  equal('offer.rule.kind', "'bands'"),
]);
publish('offer', 'Publish the revised single-band offer');
offers('Member sees revised single band', 'offer', true, 'member', [
  equal('offer.revision', '2'),
  equal('offer.rule.kind', "'band'"),
]);
pause('offer');
offers('Paused offer is hidden', 'offer', false);
request(
  'Cannot pause twice',
  'POST',
  action('offer', 'pause'),
  'publisher',
  400,
  version('offer'),
);
request(
  'Create an organization for voucher membership',
  'POST',
  '/admin/organizations',
  'publisher',
  201,
  {
    name: 'Postman campaign voucher fixtures',
    managerMayaId: ref('member_maya'),
  },
  [save('org', 'data.id')],
);
const roster = '/organizations/' + ref('org') + '/members';
request('Manager enrolls the test member', 'POST', roster, 'member', 204, {
  mayaId: ref('member_maya'),
});
const voucher = {
  id: ref('voucher_uuid'),
  code: ref('code'),
  maxUsesPerMember: 2,
  organizationScope: 'selected',
  organizationIds: [ref('org')],
  pharmacyIds: [ref('publisher_pharmacy')],
  benefit: { kind: 'percent', percent: 50 },
};
const otherBenefits = [
  ['fixed', { kind: 'discount', paisa: 50000 }, 'inherit'],
  ['points', { kind: 'points', points: 30 }, 'anyMember'],
  ['factor', { kind: 'multiplier', factor: 5 }, 'inherit'],
];
const voucherRule = {
  kind: 'voucher',
  earnRegularPoints: false,
  vouchers: [
    voucher,
    ...otherBenefits.map(([key, benefit, organizationScope]) => ({
      ...voucher,
      id: ref(key + '_uuid'),
      code: ref(key + '_code'),
      organizationScope,
      organizationIds: [],
      pharmacyIds: [],
      benefit,
    })),
  ],
};
draft('voucher', voucherRule, {}, [
  guid('voucher_uuid'),
  save('code', "'PM-' + pm.variables.replaceIn('{{$guid}}').toUpperCase()"),
  ...otherBenefits.flatMap(([key]) => [
    guid(key + '_uuid'),
    save(key + '_code', get(key + '_uuid') + '.toUpperCase()'),
  ]),
]);
const quote = {
  mayaId: ref('member_maya'),
  pharmacyId: ref('publisher_pharmacy'),
  voucherCode: ref('code'),
};
preview('voucher', 'Preview scoped percentage discount', quote, [
  equal('data.checkout.winner', "'voucher'"),
  equal('data.checkout.discountPaisa', '7500'),
  equal('data.checkout.payablePaisa', '7500'),
]);
for (const [key, discount, points] of [
  ['fixed', 15000, 0],
  ['points', 0, 30],
  ['factor', 0, 8],
]) {
  preview(
    'voucher',
    'Preview ' + key + ' voucher benefit',
    { ...quote, voucherCode: ref(key + '_code') },
    [
      equal('data.checkout.winner', "'voucher'"),
      equal('data.checkout.discountPaisa', String(discount)),
      equal('data.checkout.points', String(points)),
    ],
  );
}
for (const [name, over] of [
  ['wrong code', { voucherCode: 'MISSING' }],
  ['other pharmacy', { pharmacyId: ref('other_admin_pharmacy') }],
  ['other member', { mayaId: ref('outsider_maya') }],
  ['closed window', { date: '2019-01-01' }],
]) {
  preview('voucher', 'Voucher excludes ' + name, { ...quote, ...over }, [
    equal('data.checkout.voucherEligible', 'false'),
    equal('data.checkout.winner', "'ordinary'"),
  ]);
}
publish('voucher');
offers('Public terms conceal the voucher code', 'voucher', true, 'member', [
  equal('offer.voucherOffer', 'true'),
  'pm.expect(JSON.stringify(offer)).not.to.include(' + get('code') + ');',
]);
draft('duplicate', voucherRule);
request(
  'Reject duplicate live voucher code',
  'POST',
  action('duplicate', 'publish'),
  'publisher',
  409,
  version('duplicate'),
);
request('Read enrolled membership', 'GET', roster, 'member', 200, null, [
  'const row = data.find(item => item.mayaId === ' + get('member_maya') + ');',
  save('membership', 'row.id'),
]);
request(
  'Manager ends the test membership',
  'DELETE',
  roster + '/' + ref('membership'),
  'member',
  204,
);
preview('voucher', 'Removed membership invalidates the voucher', quote, [
  equal('data.checkout.voucherEligible', 'false'),
]);
preview(
  'voucher',
  'Unrestricted voucher allows unaffiliated members',
  {
    ...quote,
    voucherCode: ref('fixed_code'),
    pharmacyId: ref('other_admin_pharmacy'),
  },
  [equal('data.checkout.voucherEligible', 'true')],
);
preview(
  'voucher',
  'Any-membership voucher excludes an unaffiliated member',
  { ...quote, voucherCode: ref('points_code') },
  [equal('data.checkout.voucherEligible', 'false')],
);
pause('voucher');
publish('duplicate');
pause('duplicate');

function purchaseBody(key, gross, discount = 0, spend = 0) {
  return {
    checkoutKey: ref(key),
    memberId: ref('member_id'),
    originalEligibleBill: gross,
    standardDiscount: discount,
    pointsToRedeem: spend,
    items: [
      {
        medicationId: 'postman-fixture',
        name: 'Postman fixture item',
        quantity: 2,
        lineAmount: gross,
      },
    ],
  };
}
function visitBody(key, gross, spend = 0) {
  return {
    clientVisitId: ref(key),
    memberId: ref('member_id'),
    totalPrice: gross,
    pointsToRedeem: spend,
    lineAmounts: [gross],
    items: [{ name: 'Postman fixture item', quantity: 2 }],
  };
}
function checkout(name, route, body, key, winner, points, campaign, freshKey) {
  const checks = [
    equal('data.purchase.rewardDecision.winner', JSON.stringify(winner)),
    equal('data.reward.pointsEarned', String(points)),
    equal('data.purchase.pointsEarned', String(points)),
    equal('data.purchase.memberId', get('member_id')),
    'pm.expect(data.purchase._id).to.match(/^[a-f\\d]{24}$/i);',
  ];
  if (campaign)
    checks.push(
      equal('data.purchase.rewardDecision.campaignId', get(campaign)),
      equal(
        'data.purchase.rewardDecision.campaignRevision',
        get(campaign + '_r'),
      ),
    );
  if (key) checks.push(save(key, 'data.purchase._id'));
  request(
    name,
    'POST',
    '/health/' + route,
    'pharmacist',
    201,
    body,
    checks,
    freshKey ? [guid(freshKey)] : [],
  );
}
const wallet = '/health/rewards';
function walletCheck(name, checks) {
  request(name, 'GET', wallet, 'member', 200, null, checks);
}
function grant(key, rule, over) {
  draft(key, rule, over);
  publish(key);
}
function runStart(
  key,
  label,
  id,
  select,
  status = 201,
  checks = [],
  fresh = true,
) {
  request(
    label,
    'POST',
    action(key, 'grant-runs'),
    'publisher',
    status,
    { revision: number(key + '_r'), runId: ref(id), ...select },
    checks,
    fresh ? [guid(id)] : [],
  );
}
function advance(key, label, id, checks, status = 201) {
  request(
    label,
    'POST',
    action(key, 'grant-runs/' + ref(id) + '/advance'),
    'publisher',
    status,
    undefined,
    checks,
  );
}
function audit(label, id, checks) {
  request(
    label,
    'GET',
    api + '/wallet-audit/' + ref(id),
    'publisher',
    200,
    null,
    checks,
  );
}
begin(3, 'Wallet, targeted grants and returns');
staff('pharmacist', 'pharmacist');
staff('other_admin', 'other_admin');
checkout(
  'Create a qualifying sale and fund the rolling grant budget',
  'purchases',
  purchaseBody('sale_key', 10000),
  'sale',
  'ordinary',
  100,
  null,
  'sale_key',
);
walletCheck('Read opening wallet after purchase', [
  save('opening', 'data.available'),
  'pm.expect(data.available).to.be.at.least(100);',
]);
const grantRule = {
  kind: 'grant',
  points: 9,
  budgetPoints: 9,
  maxAwardsPerMember: 1,
};
grant('grant', grantRule);
const selected = { mayaId: ref('member_maya') };
for (const [name, selection] of [
  ['one Maya ID', selected],
  ['the filtered audience', {}],
  ['an unknown Maya ID', { mayaId: 'MISSING' }],
]) {
  const count = selection.mayaId === 'MISSING' ? 0 : 1;
  request(
    'Preview ' + name,
    'POST',
    action('grant', 'grant-preview'),
    'publisher',
    201,
    { revision: number('grant_r'), ...selection },
    [
      equal('data.recipients', String(count)),
      equal('data.totalPoints', String(count * 9)),
    ],
  );
}
runStart(
  'grant',
  'Reject empty recipient selection',
  'empty_run',
  { mayaId: 'MISSING' },
  400,
);
runStart('grant', 'Freeze the selected recipient', 'run', selected, 201, [
  equal('data.pending', '1'),
  save('confirmed_run', 'data.id'),
]);
runStart(
  'grant',
  'Retry returns the original run',
  'confirmed_run',
  selected,
  201,
  [equal('data.id', get('run'))],
  false,
);
runStart(
  'grant',
  'Run key cannot change selection',
  'confirmed_run',
  {},
  409,
  [],
  false,
);
advance('grant', 'Issue the grant', 'confirmed_run', [
  equal('data.awarded', '1'),
  equal('data.pending', '0'),
]);
advance('grant', 'Retry awards no duplicate', 'confirmed_run', [
  equal('data.awarded', '1'),
  equal('data.pending', '0'),
]);
runStart('grant', 'Freeze a filtered bulk run', 'bulk', {}, 201, [
  equal('data.recipients', '1'),
]);
advance('grant', 'Enforce the per-member grant limit', 'bulk', [
  equal('data.skipped', '1'),
  equal('data.skippedReasons[0]._id', "'member-limit'"),
]);
request(
  'List both grant runs',
  'GET',
  action('grant', 'grant-runs'),
  'publisher',
  200,
  null,
  [
    'pm.expect(data.map(row => row.id)).to.include.members([' +
      get('run') +
      ',' +
      get('bulk') +
      ']);',
  ],
);
walletCheck('Grant increases available balance exactly once', [
  equal('data.available', get('opening') + ' + 9'),
]);
grant(
  'budgeted',
  { kind: 'grant', points: 10, budgetPoints: 10 },
  {
    visibility: {
      mayaIds: [ref('member_maya'), 'MAYA-LOCAL-MANAGER-A'],
      organizationIds: [],
    },
  },
);
runStart('budgeted', 'Freeze both members for budget check', 'two', {}, 201, [
  equal('data.pending', '2'),
]);
advance('budgeted', 'Campaign budget pays one of two eligible members', 'two', [
  equal('data.awarded', '1'),
  equal('data.skipped', '1'),
  equal('data.skippedReasons[0]._id', "'campaign-budget'"),
]);
pause('budgeted');
grant('capped', { kind: 'grant', points: 1000000, budgetPoints: 1000000 });
runStart('capped', 'Freeze a grant above rolling budget', 'cap_run', selected);
advance('capped', 'Rolling budget suppresses oversized grant', 'cap_run', [
  equal('data.skippedReasons[0]._id', "'budget-cap'"),
]);
pause('capped');
grant('control', grantRule, {
  visibility: { mayaIds: ['MAYA-LOCAL-OUTSIDER'], organizationIds: [] },
});
runStart('control', 'Freeze the control-group fixture', 'control_run', {});
advance('control', 'Control member receives no points', 'control_run', [
  equal('data.awarded', '0'),
  equal('data.skippedReasons[0]._id', "'control'"),
]);
pause('control');
grant('closed', grantRule, {
  earning: { from: '2020-01-01', through: '2020-01-01' },
});
runStart(
  'closed',
  'Closed earning window blocks a run',
  'closed_run',
  selected,
  409,
);
pause('closed');
runStart('grant', 'Freeze a run before pause', 'paused_run', selected);
pause('grant');
advance(
  'grant',
  'Paused revision blocks pending awards',
  'paused_run',
  [],
  409,
);
request(
  'Paused revision cannot preview grants',
  'POST',
  action('grant', 'grant-preview'),
  'publisher',
  409,
  { revision: number('grant_r') },
);
const full = '/health/purchases/' + ref('sale') + '/confirmed-full-return';
walletCheck('Record wallet immediately before return', [
  save('before_return', 'data.available'),
]);
request(
  'Pharmacist cannot confirm a return',
  'POST',
  full,
  'pharmacist',
  403,
  { returnId: ref('return_uuid') },
  [],
  [guid('return_uuid')],
);
request(
  'Another pharmacy cannot return the order',
  'POST',
  full,
  'other_admin',
  404,
  { returnId: ref('return_uuid') },
);
request(
  'Admin confirms the full return',
  'POST',
  full,
  'publisher',
  201,
  { returnId: ref('return_uuid') },
  [equal('data.purchaseId', get('sale')), save('returned', 'data.returnId')],
);
request(
  'Retry the same full return',
  'POST',
  full,
  'publisher',
  201,
  { returnId: ref('returned') },
  [equal('data.returnId', get('returned'))],
);
audit('Return UUID resolves to one reversal', 'returned', [
  equal('data.length', '1'),
  equal('data[0].kind', "'return'"),
]);
audit('Order audit contains the original credit and reversal', 'sale', [
  "pm.expect(data.map(row => row.kind)).to.include.members(['credit','return']);",
]);
walletCheck('Full return reverses only purchase earnings', [
  equal('data.available', get('before_return') + ' - 100'),
]);

begin(4, 'Purchase and visit settlement');
staff('pharmacist', 'pharmacist');
checkout(
  'Ordinary direct purchase establishes opening points',
  'purchases',
  purchaseBody('ordinary_key', 1000),
  'ordinary',
  'ordinary',
  10,
  null,
  'ordinary_key',
);
walletCheck('Capture the opening wallet', [save('opening', 'data.available')]);
request(
  'Reject tender exceeding available points',
  'POST',
  '/health/purchases',
  'pharmacist',
  409,
  { ...purchaseBody('insufficient', 100000), pointsToRedeem: 100000 },
  [],
  [guid('insufficient')],
);
grant('multiplier', multiplier, { pharmacyIds: [ref('pharmacist_pharmacy')] });
grant('bands', bands, { pharmacyIds: [ref('pharmacist_pharmacy')] });
const direct = purchaseBody('direct_key', 200, 50, 2);
const visit = visitBody('visit_key', 300, 1);
checkout(
  'Direct checkout uses the discount-adjusted band',
  'purchases',
  direct,
  'direct',
  'band',
  12,
  'bands',
  'direct_key',
);
checkout(
  'Visit checkout uses the winning multiplier',
  'visits',
  visit,
  'visit',
  'multiplier',
  9,
  'multiplier',
  'visit_key',
);
checkout(
  'Visit at the lower band boundary',
  'visits',
  visitBody('band_visit', 100),
  'band_visit_order',
  'band',
  12,
  'bands',
  'band_visit',
);
checkout(
  'Direct checkout outside all bands',
  'purchases',
  purchaseBody('multi_direct', 300),
  'multi_order',
  'multiplier',
  9,
  'multiplier',
  'multi_direct',
);
for (const [name, body, path] of [
  ['direct', { ...direct, originalEligibleBill: 201 }, 'purchases'],
  ['visit', { ...visit, totalPrice: 301 }, 'visits'],
]) {
  request(
    'Reject changed ' + name + ' retry',
    'POST',
    '/health/' + path,
    'pharmacist',
    409,
    body,
  );
}
request(
  'Member JWT cannot settle a purchase',
  'POST',
  '/health/purchases',
  'member',
  401,
  direct,
);
request(
  'Reject discount above original bill',
  'POST',
  '/health/purchases',
  'pharmacist',
  400,
  { ...direct, checkoutKey: '{{$guid}}', standardDiscount: 201 },
);
request(
  'Reject visit with inconsistent line amounts',
  'POST',
  '/health/visits',
  'pharmacist',
  400,
  { ...visit, clientVisitId: '{{$guid}}', lineAmounts: [299] },
);
pause('bands');
pause('multiplier');
for (const [name, path, body, order, points] of [
  ['direct', 'purchases', direct, 'direct', 12],
  ['visit', 'visits', visit, 'visit', 9],
]) {
  request(
    'Replay original ' + name + ' after campaign pause',
    'POST',
    '/health/' + path,
    'pharmacist',
    201,
    body,
    [
      equal('data.purchase._id', get(order)),
      equal('data.purchase.pointsEarned', String(points)),
      equal('data.purchase.pointsSpent', String(body.pointsToRedeem)),
      equal(
        'data.purchase.cashPaidAmount',
        String(
          (body.totalPrice ??
            body.originalEligibleBill - body.standardDiscount) -
            body.pointsToRedeem,
        ),
      ),
    ],
  );
  audit('One hold and capture for ' + name, order, [
    "for (const kind of ['hold','spend','credit']) pm.expect(data.filter(e => e.kind === kind)).to.have.lengthOf(1);",
  ]);
}
const partial =
  '/health/purchases/' + ref('direct') + '/confirmed-partial-return';
request(
  'Reject excessive returned quantity',
  'POST',
  partial,
  'publisher',
  400,
  { returnId: '{{$guid}}', cumulativeReturnedQuantities: [3] },
);
request(
  'Partially return the band order after pause',
  'POST',
  partial,
  'publisher',
  201,
  { returnId: ref('partial'), cumulativeReturnedQuantities: [1] },
  [equal('data.purchaseId', get('direct')), equal('data.retainedPoints', '1')],
  [guid('partial')],
);
request(
  'Retry the same partial return',
  'POST',
  partial,
  'publisher',
  201,
  { returnId: ref('partial'), cumulativeReturnedQuantities: [1] },
  [equal('data.returnId', get('partial'))],
);
request(
  'Reject reused return ID with changed quantities',
  'POST',
  partial,
  'publisher',
  409,
  { returnId: ref('partial'), cumulativeReturnedQuantities: [2] },
);
audit('Partial return has one audit entry', 'partial', [
  equal('data.length', '1'),
  equal('data[0].kind', "'return'"),
]);
request(
  'Return the remaining units',
  'POST',
  '/health/purchases/' + ref('direct') + '/confirmed-full-return',
  'publisher',
  201,
  { returnId: ref('full') },
  [equal('data.purchaseId', get('direct'))],
  [guid('full')],
);
walletCheck('Tender restores once and the original award reverses', [
  equal('data.available', get('opening') + ' + 9 + 12 + 9 - 1'),
  equal('data.held', '0'),
]);
checkout(
  'Ordinary visit after promotions end',
  'visits',
  visitBody('ordinary_visit', 100),
  'ordinary_visit_order',
  'ordinary',
  1,
  null,
  'ordinary_visit',
);
request(
  'Partial visit return uses the original multiplier after pause',
  'POST',
  '/health/purchases/' + ref('visit') + '/confirmed-partial-return',
  'publisher',
  201,
  { returnId: ref('visit_return'), cumulativeReturnedQuantities: [1] },
  [equal('data.retainedPoints', '4.5')],
  [guid('visit_return')],
);

begin(5, 'Voucher checkout and campaign links');
staff('pharmacist', 'pharmacist');
const phase5Voucher = {
  id: ref('voucher_id'),
  code: ref('voucher_code'),
  maxUsesPerMember: 2,
  organizationScope: 'inherit',
  organizationIds: [],
  pharmacyIds: [],
  benefit: { kind: 'percent', percent: 50 },
};
draft(
  'promotion',
  { kind: 'voucher', earnRegularPoints: false, vouchers: [phase5Voucher] },
  {},
  [
    guid('voucher_id'),
    save('voucher_code', get('voucher_id') + '.toUpperCase()'),
  ],
);
publish('promotion');
request(
  'Publisher issues a shareable campaign link',
  'POST',
  action('promotion', 'links'),
  'publisher',
  201,
  version('promotion'),
  [
    'pm.expect(data.path).to.match(/^\\/campaign-link\\?token=[a-f0-9]{64}$/);',
    save('link_id', 'data.linkId'),
    save('link_token', "data.path.split('token=')[1]"),
  ],
);
const actionAudience = (kind, id) => ({
  ...audience(),
  action: {
    kind,
    campaignId: ref('promotion'),
    actionId: ref(id),
  },
});
const follower = { kind: 'grant', points: 1, budgetPoints: 10 };
draft('claim_offer', follower, {
  visibility: actionAudience('link', 'link_id'),
});
publish('claim_offer');
offers('Link-only offer is hidden before claiming', 'claim_offer', false);
request(
  'Open a sign-in handoff',
  'POST',
  '/campaign-links/handoff',
  null,
  201,
  { token: ref('link_token') },
  [
    'pm.expect(data.token).to.match(/^[a-f0-9]{64}$/);',
    save('handoff', 'data.token'),
  ],
);
const claim = { token: ref('handoff'), channel: 'web' };
const claimPath = '/members/me/campaign-links/claim';
request('Anonymous handoff cannot claim', 'POST', claimPath, null, 401, claim);
request(
  'Signed-in member claims the link',
  'POST',
  claimPath,
  'member',
  201,
  claim,
  [equal('data.linkId', get('link_id')), save('claim_time', 'data.claimedAt')],
);
request(
  'App replay preserves the original claim',
  'POST',
  claimPath,
  'member',
  201,
  { ...claim, channel: 'app' },
  [equal('data.claimedAt', get('claim_time'))],
);
offers('Claim makes the linked offer visible', 'claim_offer', true);
draft('redemption_offer', follower, {
  visibility: actionAudience('voucher', 'voucher_id'),
});
publish('redemption_offer');
const quotePath = '/health/checkout/quote';
const quoteBody = {
  memberId: ref('member_id'),
  eligiblePaisa: 10000,
  paidPaisa: 10000,
  voucherCode: ref('voucher_code'),
};
request(
  'Member cannot issue a checkout quote',
  'POST',
  quotePath,
  'member',
  401,
  quoteBody,
);
request(
  'Unknown code cannot discount a purchase',
  'POST',
  quotePath,
  'pharmacist',
  201,
  { ...quoteBody, voucherCode: 'POSTMAN-MISSING' },
  [equal('data.voucherEligible', 'false'), equal('data.discountPaisa', '0')],
);
for (const [index, path, body] of [
  [0, 'purchases', purchaseBody('direct_key', 100)],
  [1, 'visits', visitBody('visit_key', 100)],
]) {
  request(
    'Quote voucher for ' + path,
    'POST',
    quotePath,
    'pharmacist',
    201,
    quoteBody,
    [
      equal('data.voucherEligible', 'true'),
      equal('data.remainingUses', String(2 - index)),
      equal('data.payablePaisa', '5000'),
      equal('data.points', '0'),
      save('fingerprint', 'data.quoteFingerprint'),
    ],
  );
  if (index === 0)
    offers(
      'Quote alone does not count as a redemption',
      'redemption_offer',
      false,
    );
  const charge = {
    ...body,
    voucherCode: ref('voucher_code'),
    quoteFingerprint: ref('fingerprint'),
  };
  const salePath = '/health/' + path;
  request(
    'Complete discounted ' + path,
    'POST',
    salePath,
    'pharmacist',
    201,
    charge,
    [
      equal('data.purchase.customerPaidAmount', '50'),
      equal('data.reward.pointsEarned', '0'),
      equal('data.purchase.rewardDecision.voucherId', get('voucher_id')),
      save('sale_id', 'data.purchase._id'),
    ],
    [guid(index === 0 ? 'direct_key' : 'visit_key')],
  );
  request(
    'Retry discounted ' + path,
    'POST',
    salePath,
    'pharmacist',
    201,
    charge,
    [equal('data.purchase._id', get('sale_id'))],
  );
  if (index === 0)
    offers(
      'Confirmed voucher use unlocks the redemption offer',
      'redemption_offer',
      true,
    );
}
request(
  'Two committed uses exhaust the voucher',
  'POST',
  quotePath,
  'pharmacist',
  201,
  quoteBody,
  [equal('data.remainingUses', '0'), equal('data.voucherEligible', 'false')],
);
pause('redemption_offer');
pause('claim_offer');
pause('promotion');

export const campaigns = {
  info: {
    name: 'Midas campaign integrations',
    schema:
      'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  item: folders,
};
