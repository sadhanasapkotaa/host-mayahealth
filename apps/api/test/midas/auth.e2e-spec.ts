import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import {
  Controller,
  Get,
  UseGuards,
  type INestApplication,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getConnectionToken, MongooseModule } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { type Connection } from 'mongoose';
import { randomUUID } from 'node:crypto';
import { SignJWT } from 'jose';
import request from 'supertest';
import { configureApp } from '../../src/app.setup.js';
import {
  MidasModule,
  CurrentPartner,
  RequireScopes,
} from '../../src/modules/midas/midas.module.js';
import { PartnerAuthGuard } from '../../src/modules/midas/auth/guards/partner-auth.guard.js';
import { ScopesGuard } from '../../src/modules/midas/auth/guards/scopes.guard.js';
import { configureMidasHttp } from '../../src/modules/midas/auth/midas-http.js';
import { PartnersService } from '../../src/modules/midas/partners/partners.service.js';
import { JwtStrategy } from '../../src/modules/auth/strategies/jwt.strategy.js';
import { JwtAuthGuard } from '../../src/modules/auth/guards/jwt-auth.guard.js';
import { StaffJwtStrategy } from '../../src/modules/staff/staff-jwt.strategy.js';
import { StaffJwtGuard } from '../../src/modules/staff/staff-jwt.guard.js';
import { fakePartner, rsa, testConfig, tokenBody } from './fake-partner.js';

@Controller('midas/probe')
@UseGuards(PartnerAuthGuard, ScopesGuard)
class ProtectedProbe {
  @Get() @RequireScopes('points:read') read(
    @CurrentPartner() partner: unknown,
  ) {
    return partner;
  }
  @Get('earn') @RequireScopes('points:earn') earn() {
    return true;
  }
  @Get('unannotated') unannotated() {
    return true;
  }
}
@Controller('domain-probe')
class DomainProbe {
  @Get('member') @UseGuards(JwtAuthGuard) member() {
    return true;
  }
  @Get('staff') @UseGuards(StaffJwtGuard) staff() {
    return true;
  }
}
describe('Midas HTTP and persistence', () => {
  let app: INestApplication, partners: PartnersService, db: Connection;
  const dbName = 'midas_test_' + randomUUID().replaceAll('-', '');
  const a = fakePartner(),
    b = fakePartner();
  let clientId: string;
  const path = '/midas/v1/auth/token';
  const post = () => request(app.getHttpServer()).post(path);
  const probe = (token: string, suffix = '') =>
    request(app.getHttpServer())
      .get('/midas/probe' + suffix)
      .set('Authorization', 'Bearer ' + token);
  beforeAll(async () => {
    const config = testConfig(rsa());
    config.set('JWT_SECRET', randomUUID());
    config.set('JWT_ACCESS_SECRET', randomUUID());
    config.set('MIDAS_RATE_LIMIT_IP', 100);
    config.set('MIDAS_RATE_LIMIT_ISSUER', 50);
    const module = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(
          process.env.MIDAS_TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017',
          { dbName, serverSelectionTimeoutMS: 3000 },
        ),
        MidasModule,
      ],
      controllers: [ProtectedProbe, DomainProbe],
      providers: [
        {
          provide: JwtStrategy,
          useFactory: () => new JwtStrategy({} as never, config, {} as never),
        },
        {
          provide: StaffJwtStrategy,
          useFactory: () => new StaffJwtStrategy(config, {} as never),
        },
      ],
    })
      .overrideProvider(ConfigService)
      .useValue(config)
      .compile();
    app = module.createNestApplication();
    configureApp(app);
    configureMidasHttp(app);
    await app.init();
    db = app.get(getConnectionToken());
    partners = app.get(PartnersService);
    clientId = (
      await partners.create('POS', ['points:read'], (await a).publicPem)
    ).clientId;
  });
  afterAll(async () => {
    try {
      if (db?.name === dbName) await db.dropDatabase();
    } finally {
      await app?.close();
    }
  });
  it('validates form and JSON, scopes, key overlap and immediate invalidation', async () => {
    const old = await a,
      next = await b;
    const jwt = () => old.assertion(clientId);
    const first = await post()
      .type('form')
      .send(tokenBody(await jwt()))
      .expect(200)
      .expect('Cache-Control', 'no-store')
      .expect('Pragma', 'no-cache');
    await probe(first.body.access_token).expect(200);
    for (const domain of ['member', 'staff'])
      await request(app.getHttpServer())
        .get('/domain-probe/' + domain)
        .set('Authorization', 'Bearer ' + first.body.access_token)
        .expect(401);
    await probe(first.body.access_token, '/unannotated').expect(403, {
      error: 'insufficient_scope',
    });
    await probe(first.body.access_token, '/earn')
      .expect(403)
      .expect('WWW-Authenticate', 'Bearer error="insufficient_scope"');
    await expect(partners.addKey(clientId, old.publicPem)).rejects.toThrow();
    await expect(
      partners.create('duplicate', [], old.publicPem),
    ).rejects.toThrow();
    await expect(
      partners.revokeKey(clientId, old.kid, false),
    ).rejects.toThrow();
    await partners.addKey(clientId, next.publicPem);
    for (const key of [old, next])
      await post()
        .send(tokenBody(await key.assertion(clientId)))
        .expect(200);
    await partners.revokeKey(clientId, old.kid, false);
    await post()
      .send(tokenBody(await jwt()))
      .expect(401, {
        error: 'invalid_client',
        error_description: 'The assertion signing key has been revoked.',
      });
    await post()
      .send(tokenBody(await next.assertion(clientId)))
      .expect(200);
    await probe(first.body.access_token).expect(200);
    await partners.setScopes(clientId, ['points:earn']);
    await probe(first.body.access_token).expect(401);
    await partners.setStatus(clientId, 'suspended');
    await post()
      .send(tokenBody(await next.assertion(clientId)))
      .expect(401);
    await partners.setStatus(clientId, 'active');
    await post()
      .send(tokenBody(await next.assertion(clientId)))
      .expect(200);
    await partners.setStatus(clientId, 'revoked');
    await expect(partners.setStatus(clientId, 'active')).rejects.toThrow();
  });
  it('consumes each jti atomically per partner', async () => {
    const jti = randomUUID();
    for (const name of ['one', 'two']) {
      const key = await fakePartner(),
        p = await partners.create(name, [], key.publicPem);
      const body = tokenBody(await key.assertion(p.clientId, { jti }));
      const results = await Promise.all([post().send(body), post().send(body)]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 401]);
      expect(results.find((r) => r.status === 401)?.body).toEqual({
        error: 'invalid_client',
        error_description:
          'This jti has already been used. Sign a new assertion with a fresh jti.',
      });
    }
  });
  it('handles malformed bodies, grants and foreign-domain credentials', async () => {
    for (const body of [
      {},
      { ...tokenBody('x'), extra: true },
      { ...tokenBody('x'), client_id: null },
      tokenBody('x'.repeat(4097)),
    ])
      await post().send(body).expect(400, { error: 'invalid_request' });
    await post()
      .type('json')
      .send('{')
      .expect(400, { error: 'invalid_request' });
    await post()
      .type('json')
      .send(JSON.stringify({ data: 'x'.repeat(16384) }))
      .expect(400, { error: 'invalid_request' });
    await post()
      .send({ ...tokenBody('x'), grant_type: 'password' })
      .expect(400, { error: 'unsupported_grant_type' });
    for (const domain of ['member', 'staff']) {
      const secret = app
        .get(ConfigService)
        .getOrThrow<string>(
          domain === 'member' ? 'JWT_SECRET' : 'JWT_ACCESS_SECRET',
        );
      const token = await new SignJWT({ sub: 'human', iss: domain })
        .setProtectedHeader({ alg: 'HS256' })
        .sign(new TextEncoder().encode(secret));
      await post()
        .send(tokenBody(token))
        .expect(401, {
          error: 'invalid_client',
          error_description: 'The assertion alg header must be RS256.',
        });
      await probe(token)
        .expect(401, { error: 'invalid_token' })
        .expect('WWW-Authenticate', 'Bearer error="invalid_token"');
    }
  });
  it('limits both issuer and IP and returns Retry-After', async () => {
    const key = await a;
    const body = tokenBody(await key.assertion('unknown-issuer'));
    for (let i = 0; i < 50; i++) await post().send(body).expect(401);
    await post()
      .send(body)
      .expect(429, { error: 'rate_limited' })
      .expect('Retry-After', /^\d+$/);
    let status = 400;
    for (let i = 0; i <= 100 && status === 400; i++)
      status = (await post().send({})).status;
    expect(status).toBe(429);
  });
});
