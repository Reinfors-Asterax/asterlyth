# ASTGAT Verification Platform (SDK + API)

Standalone anti-alt, browser integrity, Proof-of-Work, and VPN/Proxy verification service for websites.

## Features
- **Browser Integrity & Anti-Tamper**: Validates Canvas stability, WebGL renderer/extensions, AudioContext, WebAssembly, font profile, timing jitter, and native API integrity.
- **Anti-Bot Proof-of-Work & Turnstile**: SHA-256 CPU challenge (`POW_DIFFICULTY`) plus optional Cloudflare Turnstile verification.
- **Multi-Account / Alt Detection**: Scores device fingerprint, signed server device cookie (`aa_device`), GPU/CPU/environment/media hashes, and IP history per website.
- **Offline VPN / Proxy / Tor / Datacenter Detection**: Uses `Merged-IP.mmdb` (`maxmind`) with optional ProxyCheck fallback.
- **SDK + REST API + Webhooks**: Includes a Browser Client SDK (`/sdk/astgat.js`), Node.js Server SDK (`sdk/node/index.js`), hosted `/verify` page, and HMAC-SHA256 signed webhooks.

## Quick Start

1. Copy `.env.example` to `.env` and configure `SESSION_SECRET` / `ADMIN_SECRET`.
2. Start the server:
   ```bash
   npm start
   ```
3. Create an API key for a website:
   ```bash
   npm run key:create -- "My Website" "https://mywebsite.com/webhooks/astgat"
   ```

## Website Integration

### 1. Backend (Node.js SDK)
```js
const { AstgatClient } = require('./sdk/node');

const astgat = new AstgatClient({
  apiKey: process.env.ASTGAT_API_KEY,
  baseUrl: 'https://verify.yourdomain.com'
});

// Create a verification session for your user
const session = await astgat.createSession({
  userId: 'user_12345',
  redirectUrl: 'https://mywebsite.com/auth/verified',
  policy: { blockVpn: true, requireDesktop: false }
});

// Verify a one-time token returned from the client
const verified = await astgat.verifyToken(tokenFromClient);
```

### 2. Frontend (Browser SDK)
```html
<script src="https://verify.yourdomain.com/sdk/astgat.js"></script>
<script>
  // Headless verification
  const outcome = await AstgatVerify.verify({
    baseUrl: 'https://verify.yourdomain.com',
    sessionId: 'ses_...'
  });
  // Send outcome.verificationToken to your backend
</script>
```
