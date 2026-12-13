// Verifies that an HTTPS request really comes from Amazon Alexa.
// https://developer.amazon.com/en-US/docs/alexa/custom-skills/host-a-custom-skill-as-a-web-service.html
// Uses only Node's built-in crypto (fast, no extra libraries).
const crypto = require('crypto');
const https = require('https');
const tls = require('tls');

const CERT_DOMAIN = 'echo-api.amazon.com';
const MAX_AGE_SECONDS = 150;
const certCache = new Map();
let trustedRoots;

function header(headers, name) {
  const key = Object.keys(headers || {}).find((k) => k.toLowerCase() === name.toLowerCase());
  return key ? headers[key] : undefined;
}

function checkCertUrl(raw) {
  const url = new URL(raw);
  const path = require('path').posix.normalize(url.pathname);
  if (url.protocol !== 'https:') throw new Error('cert URL must be https');
  if (url.hostname.toLowerCase() !== 's3.amazonaws.com') throw new Error(`bad cert host ${url.hostname}`);
  if (!path.startsWith('/echo.api/')) throw new Error(`bad cert path ${url.pathname}`);
  if (url.port && url.port !== '443') throw new Error(`bad cert port ${url.port}`);
}

function download(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { timeout: 4000 }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`cert download failed: HTTP ${res.statusCode}`));
      }
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve(data));
    });
    req.on('timeout', () => req.destroy(new Error('cert download timed out')));
    req.on('error', reject);
  });
}

function splitPem(pem) {
  const blocks = pem.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) || [];
  return blocks.map((b) => new crypto.X509Certificate(b));
}

function roots(extraRoots) {
  if (extraRoots) return extraRoots;
  if (!trustedRoots) trustedRoots = tls.rootCertificates.map((p) => new crypto.X509Certificate(p));
  return trustedRoots;
}

function validateChain(chain, now, extraRoots) {
  if (!chain.length) throw new Error('empty certificate chain');
  const leaf = chain[0];
  if (now < new Date(leaf.validFrom) || now > new Date(leaf.validTo)) throw new Error('signing certificate expired');
  const sans = (leaf.subjectAltName || '').split(',').map((s) => s.trim().toLowerCase());
  if (!sans.includes(`dns:${CERT_DOMAIN}`)) throw new Error(`${CERT_DOMAIN} missing from certificate`);

  for (let i = 0; i < chain.length - 1; i++) {
    if (!chain[i].checkIssued(chain[i + 1]) || !chain[i].verify(chain[i + 1].publicKey)) {
      throw new Error(`certificate chain broken at position ${i}`);
    }
  }
  // The chain is trusted once any certificate in it is (or is issued by) a trusted root.
  // Amazon's chain ends with a cross-signed root, so the last certificate may not be in the store.
  const trustStore = roots(extraRoots);
  const trusted = chain.some((cert) =>
    trustStore.some((r) => r.fingerprint256 === cert.fingerprint256 || (cert.checkIssued(r) && cert.verify(r.publicKey)))
  );
  if (!trusted) throw new Error('certificate chain does not lead to a trusted root');
}

/**
 * Throws if the request is not a genuine, fresh Alexa request.
 * @param {string} body raw request body
 * @param {object} headers request headers
 * @param {object} [opts] test hooks: { roots: X509Certificate[], fetch: (url) => Promise<string>, now: Date }
 */
async function verifyAlexaRequest(body, headers, opts = {}) {
  const certUrl = header(headers, 'SignatureCertChainUrl');
  const signature = header(headers, 'Signature-256');
  if (!certUrl) throw new Error('missing SignatureCertChainUrl header');
  if (!signature) throw new Error('missing Signature-256 header');
  checkCertUrl(certUrl);

  const now = opts.now || new Date();
  let leaf = certCache.get(certUrl);
  if (!leaf || now > new Date(leaf.validTo)) {
    const chain = splitPem(await (opts.fetch || download)(certUrl));
    validateChain(chain, now, opts.roots);
    leaf = chain[0];
    certCache.set(certUrl, leaf);
  }

  if (!crypto.verify('RSA-SHA256', Buffer.from(body, 'utf8'), leaf.publicKey, Buffer.from(signature, 'base64'))) {
    throw new Error('signature does not match request body');
  }

  const ts = Date.parse(JSON.parse(body).request?.timestamp);
  if (!ts || Math.abs(now.getTime() - ts) > MAX_AGE_SECONDS * 1000) throw new Error('request timestamp too old');
}

module.exports = { verifyAlexaRequest };
