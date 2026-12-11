import 'reflect-metadata';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { createConnection } from 'mongoose';
import { readFile } from 'node:fs/promises';
import { userInfo } from 'node:os';
import { parseArgs } from 'node:util';
import { PartnersService } from '../partners.service.js';
import { PARTNER_MODEL, partnerSchema } from '../partners.schema.js';

const command = process.argv[2];
const commands = [
  'create',
  'key:add',
  'key:revoke',
  'scopes:set',
  'activate',
  'suspend',
  'revoke',
  'tokens:invalidate',
];
let clientId: string | undefined;
let actor: string | undefined;
async function main() {
  try {
    actor = userInfo().username;
  } catch {
    const config = new ConfigService();
    actor = config.get<string>('USERNAME') ?? config.get<string>('USER');
  }
  if (!actor) throw new Error('Unable to identify the provisioning actor');
  if (!commands.includes(command))
    throw new Error('Unknown provisioning command');
  const { values } = parseArgs({
    args: process.argv.slice(3),
    options: {
      'client-id': { type: 'string' },
      name: { type: 'string' },
      scopes: { type: 'string' },
      'public-key-file': { type: 'string' },
      kid: { type: 'string' },
      force: { type: 'boolean' },
    },
    strict: true,
  });
  function required(value: string | undefined, name: string) {
    if (value === undefined) throw new Error('Missing --' + name);
    return value;
  }
  clientId =
    command === 'create'
      ? undefined
      : required(values['client-id'], 'client-id');
  if (clientId && !/^midas_[A-Z2-7]{20}$/.test(clientId))
    throw new Error('Invalid client ID');
  const grants = () =>
    required(values.scopes, 'scopes')
      .split(/[\s,]+/)
      .filter(Boolean);
  const pem = () =>
    readFile(required(values['public-key-file'], 'public-key-file'), 'utf8');
  await ConfigModule.forRoot();
  const uri = new ConfigService().getOrThrow<string>('MONGODB_URI');
  const connection = await createConnection(uri).asPromise();
  try {
    const partners = new PartnersService(
      connection.model(PARTNER_MODEL, partnerSchema),
    );
    await partners.onModuleInit();
    if (command === 'create') {
      const created = await partners.create(
        required(values.name, 'name'),
        grants(),
        await pem(),
      );
      clientId = created.clientId;
      return created;
    }
    const id = required(clientId, 'client-id');
    switch (command) {
      case 'key:add':
        return await partners.addKey(id, await pem());
      case 'key:revoke':
        await partners.revokeKey(
          id,
          required(values.kid, 'kid'),
          values.force === true,
        );
        break;
      case 'scopes:set':
        await partners.setScopes(id, grants());
        break;
      case 'activate':
        await partners.setStatus(id, 'active');
        break;
      case 'suspend':
        await partners.setStatus(id, 'suspended');
        break;
      case 'revoke':
        await partners.setStatus(id, 'revoked');
        break;
      case 'tokens:invalidate':
        await partners.invalidate(id);
        break;
    }
    return { clientId: id };
  } finally {
    await connection.close();
  }
}
try {
  console.log(JSON.stringify(await main()));
} catch (error) {
  process.exitCode = 1;
  // Database and parser diagnostics can include submitted values.
  const safeMessages = [
    'Private key supplied. Ask the partner to generate a new pair.',
    'Expected an RSA public key of at least 2048 bits',
    'Unknown Midas scope',
    'Partner state does not permit this operation',
  ];
  console.error(
    error instanceof Error && safeMessages.includes(error.message)
      ? error.message
      : 'Provisioning failed. Check arguments, duplicate keys, and database availability.',
  );
} finally {
  console.error(
    JSON.stringify({
      actor: actor ?? null,
      command: commands.includes(command)
        ? 'midas:partner:' + command
        : 'unknown',
      clientId:
        clientId && /^midas_[A-Z2-7]{20}$/.test(clientId) ? clientId : null,
      timestamp: new Date().toISOString(),
      success: !process.exitCode,
    }),
  );
}
