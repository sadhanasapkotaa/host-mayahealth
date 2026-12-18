# Midas partner authentication

Configure the eight required `MIDAS_` settings in [the API environment example](../.env.example). The issuer and public token URL must use HTTPS outside local development. Supply the current PKCS#8 signing key from the environment's secret store and its corresponding SPKI verification key in `MIDAS_VERIFY_KEYS`. Use a separate pair for each environment. Startup validates the configuration and creates the MongoDB indexes.

If an ingress terminates TLS, set `MIDAS_TRUSTED_PROXIES` to its source IPs or CIDRs and configure it to overwrite forwarded protocol and client IP headers. The token endpoint enforces independent rolling one-minute limits in MongoDB. `MIDAS_RATE_LIMIT_IP` and `MIDAS_RATE_LIMIT_ISSUER` each default to 10.

## Provision a partner

Build the API with `pnpm --filter api build` before running the administrative commands. Run them from an operator environment with the target `MONGODB_URI` and restricted database credentials. The CLI records the OS user and outcome on stderr. Capture stderr in the deployment's audit logs.

The partner generates its own RSA pair and supplies the SPKI public PEM. If an operator receives private material, have the partner generate a new pair.

```sh
pnpm --filter api midas:partner:create --name "POS partner" --scopes customers:create,points:read --public-key-file partner-public.pem
pnpm --filter api midas:partner:key:add --client-id CLIENT_ID --public-key-file next-public.pem
pnpm --filter api midas:partner:key:revoke --client-id CLIENT_ID --kid OLD_KID
pnpm --filter api midas:partner:scopes:set --client-id CLIENT_ID --scopes customers:create,points:read
pnpm --filter api midas:partner:tokens:invalidate --client-id CLIENT_ID
pnpm --filter api midas:partner:suspend --client-id CLIENT_ID
pnpm --filter api midas:partner:activate --client-id CLIENT_ID
pnpm --filter api midas:partner:revoke --client-id CLIENT_ID
```

Creation prints the client ID and public-key thumbprint. During rotation, confirm that the partner has successfully exchanged an assertion with the new key before revoking the old one. Revoking the final active key requires `--force`. For suspected compromise, also invalidate issued tokens. Partner revocation is permanent.

## Issue and consume tokens

Send a JSON or form-encoded POST to `/midas/v1/auth/token` with `grant_type=client_credentials`, `client_assertion_type=urn:ietf:params:oauth:client-assertion-type:jwt-bearer`, and the RS256-signed `client_assertion`. Use the registered thumbprint as `kid`, the client ID as both issuer and subject, the exact public token URL as audience, and a fresh 16–128 character `jti` for each exchange. Include `iat` and `exp` within the configured assertion lifetime.

Midas controllers use `@UseGuards(PartnerAuthGuard, ScopesGuard)` in that order and declare their permissions with `@RequireScopes(...)`. Read the authenticated context with `@CurrentPartner()`.

To rotate the Midas signing key, first deploy the new public key alongside the old one on every instance. Then deploy the new private key and signing key ID. Retain the old public key through the last old token's expiration plus clock tolerance.

## Read a customer's points

Send `GET /midas/v1/customers/{memberId}/points` with `Authorization: Bearer <access_token>`. Use the `memberId` returned by `POST /midas/v1/customers`. The token needs `points:read` and the customer must be active and enrolled by that partner. Exchange a new assertion to get a token with the updated scopes after changing the partner's permissions.

A successful request returns the available points balance, which can be fractional or zero.

```json
{
  "memberId": "507f1f77bcf86cd799439011",
  "points": 42.5
}
```

A missing or invalid token returns `401`. A token without `points:read` returns `403`. An invalid or unknown member ID, deactivated account, or customer enrolled elsewhere returns `404`.

Run `pnpm --filter api test:e2e test/midas --runInBand` against a local MongoDB instance or set `MIDAS_TEST_MONGODB_URI`. The suite creates and removes an isolated database.
