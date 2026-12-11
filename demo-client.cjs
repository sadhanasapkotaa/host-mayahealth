const crypto = require('crypto');
const fs = require('fs');

const CLIENT_ID = 'midas_IU5ZQ53RYBJX7N3QCCB3';
const KID = '8FOu6yvXqap4uojsryMEeiDax9tcg4COvbO3AwCjR-A';
const URL_ = 'http://localhost:3001/midas/v1/auth/token'; // must match MIDAS_TOKEN_ENDPOINT_URL exactly

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const head = b64({ alg: 'RS256', typ: 'JWT', kid: KID });
const body = b64({
  iss: CLIENT_ID,
  sub: CLIENT_ID,
  aud: URL_,
  iat: now,
  exp: now + 60,
  jti: crypto.randomBytes(24).toString('hex'), // 48 chars, within 16-128
});
const sig = crypto
  .sign('RSA-SHA256', Buffer.from(`${head}.${body}`), fs.readFileSync('partner-private.pem'))
  .toString('base64url');

fetch(URL_, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    grant_type: 'client_credentials',
    client_assertion_type: 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
    client_assertion: `${head}.${body}.${sig}`,
  }),
}).then(async (r) => console.log(r.status, await r.text()));