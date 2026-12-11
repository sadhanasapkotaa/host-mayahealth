import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { calculateJwkThumbprint } from 'jose';
import { createPublicKey, randomBytes } from 'node:crypto';
import { Model, type QueryFilter, type UpdateQuery } from 'mongoose';
import { PARTNER_MODEL, type Partner } from './partners.schema.js';
import { isMidasScope } from '../auth/scopes.js';

function scopes(values: string[]) {
  if (!values.every(isMidasScope)) throw new Error('Unknown Midas scope');
  return [...new Set(values)];
}
async function partnerKey(pem: string) {
  if (pem.includes('PRIVATE KEY'))
    throw new Error(
      'Private key supplied. Ask the partner to generate a new pair.',
    );
  const key = createPublicKey(pem);
  if (
    key.asymmetricKeyType !== 'rsa' ||
    (key.asymmetricKeyDetails?.modulusLength ?? 0) < 2048
  )
    throw new Error('Expected an RSA public key of at least 2048 bits');
  return {
    kid: await calculateJwkThumbprint(key.export({ format: 'jwk' })),
    publicKeyPem: key.export({ type: 'spki', format: 'pem' }).toString(),
    alg: 'RS256',
    status: 'active',
    createdAt: new Date(),
  } as const;
}

@Injectable()
export class PartnersService {
  constructor(
    @InjectModel(PARTNER_MODEL) private readonly partners: Model<Partner>,
  ) {}
  async onModuleInit() {
    await this.partners.createIndexes();
  }
  byClientId(clientId: string) {
    return this.partners.findOne({ clientId }).lean().exec();
  }
  byId(id: string) {
    return this.partners.findById(id).lean().exec();
  }
  async create(name: string, grants: string[], pem: string) {
    const key = await partnerKey(pem);
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    const clientId =
      'midas_' +
      Array.from(randomBytes(20), (byte) => alphabet[byte & 31]).join('');
    await this.partners.create({
      clientId,
      name,
      scopes: scopes(grants),
      keys: [key],
    });
    return { clientId, kid: key.kid };
  }
  private async update(
    clientId: string,
    filter: QueryFilter<Partner>,
    update: UpdateQuery<Partner>,
    arrayFilters?: Record<string, unknown>[],
  ) {
    const result = await this.partners.updateOne(
      { clientId, status: { $ne: 'revoked' }, ...filter },
      update,
      { runValidators: true, arrayFilters },
    );
    if (!result.matchedCount)
      throw new Error('Partner state does not permit this operation');
  }
  async addKey(clientId: string, pem: string) {
    const key = await partnerKey(pem);
    await this.update(
      clientId,
      { 'keys.kid': { $ne: key.kid } },
      { $push: { keys: key } },
    );
    return { clientId, kid: key.kid };
  }
  revokeKey(clientId: string, kid: string, force: boolean) {
    return this.update(
      clientId,
      {
        keys: { $elemMatch: { kid, status: 'active' } },
        ...(!force && {
          $and: [
            { keys: { $elemMatch: { kid: { $ne: kid }, status: 'active' } } },
          ],
        }),
      },
      {
        $set: {
          'keys.$[target].status': 'revoked',
          'keys.$[target].revokedAt': new Date(),
        },
      },
      [{ 'target.kid': kid }],
    );
  }
  setScopes(clientId: string, values: string[]) {
    return this.update(
      clientId,
      {},
      { $set: { scopes: scopes(values) }, $inc: { tokenVersion: 1 } },
    );
  }
  setStatus(clientId: string, status: 'active' | 'suspended' | 'revoked') {
    return this.update(
      clientId,
      {},
      { $set: { status }, $inc: { tokenVersion: 1 } },
    );
  }
  invalidate(clientId: string) {
    return this.update(clientId, {}, { $inc: { tokenVersion: 1 } });
  }
}
