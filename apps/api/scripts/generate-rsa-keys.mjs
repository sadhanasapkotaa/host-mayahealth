import { generateKeyPairSync } from 'node:crypto';

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 3072,
  publicExponent: 65537,

  publicKeyEncoding: {
    type: 'spki',
    format: 'pem',
  },

  privateKeyEncoding: {
    type: 'pkcs8',
    format: 'pem',
  },
  
});

console.log('MIDAS_SIGNING_KEY_PRIVATE="' + privateKey.trim().replace(/\r?\n/g, '\\n') + '"');
console.log('MIDAS_VERIFY_KEYS=' + JSON.stringify([{ kid: 'local-midas', publicKeyPem: publicKey }]));