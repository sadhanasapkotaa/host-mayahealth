import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export function seal(value: unknown, key: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', Buffer.from(key, 'base64'), iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(value), 'utf8'),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
}

export function unseal<T>(value: string, key: string): T {
  const buffer = Buffer.from(value, 'base64');
  const cipher = createDecipheriv(
    'aes-256-gcm',
    Buffer.from(key, 'base64'),
    buffer.subarray(0, 12),
  );
  cipher.setAuthTag(buffer.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([
      cipher.update(buffer.subarray(28)),
      cipher.final(),
    ]).toString('utf8'),
  ) as T;
}
