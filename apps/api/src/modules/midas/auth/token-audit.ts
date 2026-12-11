import type { Request } from 'express';
export interface TokenAudit {
  reason: string;
  clientId?: string;
  kid?: string;
  jti?: string;
}
export interface MidasRequest extends Request {
  midasAudit: TokenAudit;
  midasPartner?: { id: string; clientId: string; scopes: string[] };
}
