import { randomBytes } from 'crypto';

export function generateMayaId(): string {
  const value = randomBytes(6).toString('hex').toUpperCase();

  return `MAYA-${value}`;
}

export function generateProxyMayaId(): string {
  const value = randomBytes(6).toString('hex').toUpperCase();
  return `PROXY-MAYA-${value}`;
}