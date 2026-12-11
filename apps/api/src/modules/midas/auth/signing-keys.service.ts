import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createPrivateKey, createPublicKey } from 'node:crypto';
import { importPKCS8, importSPKI } from 'jose';

export function integerSetting(
  config: ConfigService,
  name: string,
  min: number,
  fallback?: number,
) {
  const raw = config.get<string | number>(name) ?? fallback;
  if (
    !/^\d+$/.test(String(raw)) ||
    !Number.isSafeInteger(Number(raw)) ||
    Number(raw) < min
  )
    throw new Error('Invalid ' + name);
  return Number(raw);
}
@Injectable()
export class SigningKeysService {
  constructor(private readonly config: ConfigService) {}
  issuer: string;
  audience: string;
  endpoint: string;
  kid: string;
  ttl: number;
  maxLifetime: number;
  tolerance: number;
  allowHttp: boolean;
  signingKey: Awaited<ReturnType<typeof importPKCS8>>;
  readonly verificationKeys = new Map<
    string,
    Awaited<ReturnType<typeof importSPKI>>
  >();
  private setting(name: string) {
    const value = this.config.getOrThrow<string>(name);
    if (typeof value !== 'string' || !value.trim() || value !== value.trim())
      throw new Error('Invalid ' + name);
    return value;
  }
  async onModuleInit() {
    this.issuer = this.setting('MIDAS_JWT_ISSUER');
    this.endpoint = this.setting('MIDAS_TOKEN_ENDPOINT_URL');
    const env = this.config.get<string>('NODE_ENV');
    const loopback = ['localhost', '127.0.0.1', '[::1]'];
    this.allowHttp =
      ['development', 'test', 'local'].includes(env ?? '') &&
      !this.config.get('VERCEL_ENV') &&
      loopback.includes(new URL(this.endpoint).hostname);
    for (const value of [this.issuer, this.endpoint]) {
      const url = new URL(value);
      const local = this.allowHttp && loopback.includes(url.hostname);
      if (
        !(url.protocol === 'https:' || (local && url.protocol === 'http:')) ||
        url.username ||
        url.password ||
        url.search ||
        url.hash
      )
        throw new Error('Invalid Midas URL');
    }
    this.audience = this.setting('MIDAS_JWT_AUDIENCE');
    if (this.audience !== 'midas-api')
      throw new Error('Invalid MIDAS_JWT_AUDIENCE');
    this.kid = this.setting('MIDAS_SIGNING_KEY_ID');
    this.ttl = integerSetting(this.config, 'MIDAS_ACCESS_TOKEN_TTL_SECONDS', 1);
    this.maxLifetime = integerSetting(
      this.config,
      'MIDAS_ASSERTION_MAX_LIFETIME_SECONDS',
      1,
    );
    this.tolerance = integerSetting(
      this.config,
      'MIDAS_CLOCK_TOLERANCE_SECONDS',
      0,
    );
    try {
      const pem = this.config
        .getOrThrow<string>('MIDAS_SIGNING_KEY_PRIVATE')
        .replaceAll('\\n', '\n')
        .trim();
      const privateKey = createPrivateKey(pem);
      if (
        privateKey.asymmetricKeyType !== 'rsa' ||
        (privateKey.asymmetricKeyDetails?.modulusLength ?? 0) < 3072
      )
        throw new Error();
      this.signingKey = await importPKCS8(pem, 'RS256');
      const entries: unknown = JSON.parse(this.setting('MIDAS_VERIFY_KEYS'));
      if (!Array.isArray(entries)) throw new Error();
      for (const { kid, publicKeyPem } of entries) {
        if (
          typeof kid !== 'string' ||
          !kid.trim() ||
          this.verificationKeys.has(kid)
        )
          throw new Error();
        const publicPem = publicKeyPem.replaceAll('\\n', '\n');
        const key = createPublicKey(publicPem);
        if (
          key.asymmetricKeyType !== 'rsa' ||
          (key.asymmetricKeyDetails?.modulusLength ?? 0) < 3072 ||
          (kid === this.kid && !key.equals(createPublicKey(privateKey)))
        )
          throw new Error();
        for (const name of ['JWT_SECRET', 'JWT_ACCESS_SECRET']) {
          const secret = this.config.get<string>(name);
          if (
            secret?.includes('-----BEGIN') &&
            createPublicKey(secret.replaceAll('\\n', '\n')).equals(key)
          )
            throw new Error();
        }
        this.verificationKeys.set(kid, await importSPKI(publicPem, 'RS256'));
      }
      if (!this.verificationKeys.has(this.kid)) throw new Error();
    } catch {
      throw new Error(
        'Invalid Midas signing or verification key configuration',
      );
    }
  }
}
