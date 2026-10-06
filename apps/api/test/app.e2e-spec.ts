import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';

// 'supertest/types' never resolves: the runtime package ships no types/ dir
// and no exports map, and App is not re-exported from 'supertest' itself, so
// under moduleResolution nodenext the specifier is a dead end. SuperTestStatic
// is callable as (app: App, ...), so pulling the first parameter off the
// import yields the identical type without a subpath that cannot resolve.
type SupertestTarget = Parameters<typeof request>[0];

describe('AppController (e2e)', () => {
  let app: INestApplication<SupertestTarget>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  afterEach(async () => {
    await app.close();
  });
});
