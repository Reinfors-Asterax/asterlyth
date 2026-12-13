# ASTERLYTH

Standalone anti-bot, anti-alt, browser integrity, and VPN/proxy verification platform. Built with Node.js/Express, MariaDB or SQLite, and a React 19 + Tailwind v4 dashboard.

## Features

- The browser widget at `/sdk/asterlyth.js` runs in a Shadow DOM, collects browser and device signals, and can solve a SHA-256 proof-of-work challenge in a Web Worker.
- Verification combines per-project risk rules with signed device cookies (`aa_device`), device fingerprints, browser signals, and network history.
- VPN, proxy, Tor, and datacenter checks use the configured Asterax IP Intelligence API, with optional local MMDB and ProxyCheck lookups.
- The dashboard at `/dashboard` manages projects, policies, audit logs, allowlists, webhooks, and SDK snippets.
- The hosted `/verify` page supports English and Bahasa Indonesia.
- The browser SDK executes a per-challenge VM program. The server verifies the proof and enforces a 60-second, single-use challenge.
- SDK builds produce 12 real variants, 3 decoy variants, and fallback bundles. The server selects a variant per request and uses decoy bundles for bot-like fetches.

## Project Structure

```text
api/
  index.js                     # Vercel serverless entry point (reuses Express app across warm invocations)
public/sdk/
  asterlyth.js                 # Built browser Shadow DOM widget + signal collector + WebWorker PoW
sdk/
  node/index.js                # Server-side Node.js SDK (AsterlythClient)
src/
  index.js                     # Local / VPS HTTP server entry point
  config/runtimeConfig.js      # Env var parsing and defaults
  database/db.js               # Unified async DB layer (SQLite for local/tests, MariaDB/MySQL for prod)
  server/
    app.js                     # Express setup, rate limiting, security headers, SPA fallback
    routes/
      apiV1Routes.js           # Server-to-server API (/api/v1/siteverify, /sessions, /verify-token, /ip)
      gatewayRoutes.js         # Browser-facing challenge endpoints (/api/gateway/context, /challenge, /verify)
      dashboardRoutes.js       # Developer auth, project CRUD, analytics, logs, allowlist, webhook test
  services/
    verificationService.js     # Core 10-step verification pipeline, HMAC tokens, webhook dispatcher
    browserSignalValidation.js # Signal validation, anti-tamper checks, and weighted alt scoring
    vpnDetector.js             # Asterax IP Intelligence API lookup + optional ProxyCheck fallback
    urlSafety.js               # SSRF protection for outbound webhook URLs
    mailer.js                  # Password reset emails via Resend (logs to console in dev)
web/
  src/
    main.jsx                   # Client router (/, /dashboard, /verify, /privacy, /terms)
    App.jsx                    # Dashboard shell
    hooks/useDashboard.js      # Dashboard state & API handlers
    components/                # Dashboard tabs, simulator, modals, charts, language switcher
    pages/                     # LandingPage, VerifyPage, LegalPage
    lib/                       # i18n (EN/ID), theme, API helpers, top-layer dialog helpers
test/                          # Node built-in test runner suites (node --test)
```

The browser SDK source is `src/sdk/asterlyth.js`; its shared VM implementation is in `src/shared/vmEngine.js`. `scripts/build-sdk.js` creates RC4-obfuscated bundles with numeric VM opcodes under `public/sdk/` and writes the split-key pool manifest outside `public/` at `data/sdk-pool/pool-manifest.json`.

## Local Setup

Requires Node.js 22 or newer and npm 10 or newer.

From the repository root, run `npm install` before starting the application.

### Quick 3-Step Local Development (with Vercel Env)

```bash
# 1. Pull environment variables from Vercel (creates .env.local)
vercel env pull

# 2. Or create a local .env (use DB_TYPE=sqlite if not connecting to MariaDB)
cp .env.example .env

# 3. Start backend (:3000) + Vite dev server (:5173) together
npm run dev:local
```

Open `http://localhost:5173/dashboard` (Vite proxies `/api`, `/sdk`, and `/health` to the local Express server).

For production-style single-server runs (Express serving built `web/dist`), run `npm run build:web` then `npm start`.

The `npm run build:web` command only builds the web app. For deployment output that includes the SDK pool, use `npm run build`, then start the server with `NODE_ENV=production`. The full build runs the SDK builder in production mode, which requires a strong `SESSION_SECRET` and an `ENVELOPE_PRIVATE_KEY` in PKCS#8 PEM format. The build derives and embeds only the matching public key. Run it in the deployment environment before starting the server.

The sample `.env.example` uses MariaDB settings. For a local SQLite database, set `DB_TYPE=sqlite` and leave the remote database fields unused.

### Running Tests

```bash
npm test
```

Tests run against an in-memory SQLite database via Node's built-in `node:test` runner and do not require an external database.

## Environment Variables

See `.env.example` for the full list. The important ones:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port for local/VPS runs |
| `WEB_URL` | `http://localhost:3000` | Public base URL used in reset emails and hosted verify links |
| `SESSION_SECRET` | *(required in prod)* | HMAC secret for developer cookies, challenge nonces, and `vtk_` tokens |
| `ADMIN_SECRET` | *(empty)* | Enables `POST /api/v1/admin/keys` provisioning when set |
| `DB_TYPE` | `sqlite` | `sqlite`, `mariadb`, or `mysql` |
| `DB_PATH` | `./data/asterlyth.sqlite` | SQLite file path (ignored when using MariaDB/MySQL) |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL` | — | MariaDB/MySQL connection settings |
| `ASTERAX_IP_API_URL` | `https://asterax.xyz/api/ip` | Asterax IP Intelligence API endpoint for VPN/datacenter lookups |
| `ASTERAX_IP_API_KEY` | *(empty)* | API key for Asterax IP Intelligence API |
| `IP_MMDB_PATH` | *(empty)* | Optional path to local `Merged-IP.mmdb` (requires `npm install maxmind`; get it from [NetworkCats/Merged-IP-Data](https://github.com/NetworkCats/Merged-IP-Data/releases)) |
| `PROXYCHECK_API_KEY` | *(empty)* | Optional fallback for ambiguous IPs when MMDB is inconclusive |
| `POW_DIFFICULTY` | `4` | Default SHA-256 leading hex zeroes (overridable per project in dashboard) |
| `RESEND_API_KEY`, `EMAIL_FROM` | *(empty)* | Password reset email delivery via Resend (prints link to console if empty) |
| `ALLOW_REGISTRATION` | `true` | Set to `false` to lock down new developer signups |

`ENVELOPE_PRIVATE_KEY` is used only by the server and SDK build process; the browser SDK receives its matching public key for `v2.` RSA-OAEP envelopes. In `NODE_ENV=production`, the hardcoded `asterlyth-payload-v1:` fallback is rejected; only `v2.` envelopes and an explicitly configured `ENVELOPE_SALT` (retained for migration) are accepted. `AUTO_ROTATE_BURST_THRESHOLD` defaults to `25`; in production, reaching that many security signals within 10 minutes can start an SDK rotation. Rotations have a 30-minute cooldown.

## SDK pool and rotation

`npm run build` generates the SDK pool in `public/sdk/pool/` and writes `pool-manifest.json` to `data/sdk-pool/pool-manifest.json` (both ignored by Git, so each deployment must build before serving). In production (`--production` or `NODE_ENV=production`), `buildSlot: -1` fallback is rejected and key-part-B is never embedded in static bundles—instead `/api/gateway/challenge` delivers a nonce-masked `keyShare` at runtime. You can pass `--pool-size=N` to `npm run build:sdk`; the default is 12 real variants, with 3 decoys by default.

The server caches compressed pool bundles in memory, up to 5 MiB, and checks the manifest timestamp to reload a newly activated pool. PM2 schedules a pool refresh every six hours. In production, the in-memory security monitor can also start a detached build after a burst of invalid VM proofs, decoy SDK detections, or unauthorized Origin attempts. The rotation process has a 30-minute cooldown and uses a lock file to prevent duplicate builds.

For a quick single-variant build, run `npm run build:sdk -- --pool-size=1`.

In non-production builds, `scripts/build-sdk.js` accepts `--seed=<value>` (or `ASTERLYTH_BUILD_SEED`) for reproducible builds; in production (`--production` or `NODE_ENV=production`), deterministic seeds are rejected so builds always use fresh `crypto.randomBytes(32)` entropy. Use `--out-dir=<path>` to build into an isolated directory without replacing `public/sdk/`.

Byte-identical output also depends on unchanged source files, installed dependency versions, Node.js version and platform, build options, and configuration. `SDK_BUILD_MODE`, pool-size options, `SDK_DOMAIN_LOCK`, and the public key derived from `ENVELOPE_PRIVATE_KEY` affect bundle contents; `NODE_ENV` controls the production build guard. The private key itself is not embedded. Build lock tokens and temporary filenames remain nondeterministic but do not affect generated files; runtime challenge nonces, IVs, and opcode maps also remain random or session-dependent by design.

The SDK API and challenge wire format are unchanged. The internal `DEFAULT_OPCODE_MAP` export was removed; internal VM consumers should derive mappings with `deriveSessionOpcodeMap(streamKey, sessionNonce)`, including when the nonce is empty. String and VM transformations are client-side defense in depth, not authentication; the server remains authoritative.

## Integration Flows

### 1. Drop-in Widget + `siteverify` (Recommended)

Add the widget to any HTML form using your project's public `siteKey` (`asterlyth_pk_...`):

```html
<script src="https://your-asterlyth-domain.com/sdk/asterlyth.js" defer></script>

<form action="/signup" method="POST">
  <input type="email" name="email" required />
  <div class="asterlyth-widget"
    data-sitekey="asterlyth_pk_your_site_key"
    data-baseurl="https://your-asterlyth-domain.com"
    data-mode="managed"
    data-theme="auto">
  </div>
  <button type="submit">Sign Up</button>
</form>
```

When the check completes, the widget injects a hidden `<input name="asterlyth-token" value="vtk_...">` into the form. If your ASTERLYTH instance is on a different domain, set `data-baseurl` to that instance and allow your website’s origin in the project settings. Verify and consume the one-time token on your backend:

```js
const { AsterlythClient } = require('./sdk/node');

const asterlyth = new AsterlythClient({
  apiKey: process.env.ASTERLYTH_API_KEY,
  baseUrl: 'https://your-asterlyth-domain.com'
});

const check = await asterlyth.siteVerify({
  token: req.body['asterlyth-token'],
  userId: user.id
});

if (check.status === 'blocked') {
  return res.status(403).json({ error: 'Verification blocked' });
}
```

### 2. Hosted Session Flow (`/verify`)

If you prefer redirecting users to the hosted `/verify` page instead of embedding the widget:

```js
const session = await asterlyth.createSession({
  userId: 'user_12345',
  redirectUrl: 'https://myapp.com/auth/callback'
});
// Redirect the user to session.verifyUrl

// On callback, redeem the one-time token:
const verified = await asterlyth.verifyToken(req.query.verification_token);
```

### API contract and Node.js types

The complete REST endpoint contract is in [`openapi.yaml`](./openapi.yaml). The CommonJS Node client includes TypeScript declarations in `sdk/node/index.d.ts`:

```ts
import { AsterlythClient } from './sdk/node';

const asterlyth = new AsterlythClient({
  apiKey: process.env.ASTERLYTH_API_KEY!,
  baseUrl: process.env.ASTERLYTH_BASE_URL
});
const result = await asterlyth.siteVerify({ token: submittedToken, userId: account.id });
```

For a runnable Express widget integration, configure `ASTERLYTH_API_KEY`, `ASTERLYTH_SITE_KEY`, and `ASTERLYTH_BASE_URL`, then run `node examples/node-express/server.js` from the project root. Open `http://localhost:4000`. Use your own approved site key and allow the example app origin in the project settings. The API key stays on the server.

## Notes for Contributors

- **Stateless tokens + DB replay protection**: Challenge nonces and `vtk_` tokens are HMAC-SHA256 signed so any serverless instance can verify them without sticky sessions. One-time consumption is enforced in both memory and the `consumed_tokens` DB table so replay fails across cold starts.
- **Vercel serverless**: `api/index.js` wraps the Express app and reuses it across warm invocations. `vercel.json` pins the function region to `sin1`.
- **Process-local VM state**: The VM challenge store, burst counters, and rotation cooldown are in memory for each Node.js process. The rotation lock is a local filesystem lock, not a distributed lock. Browser VM verification can fail if `/api/gateway/challenge` and `/api/gateway/verify` reach different serverless instances. Automatic SDK rotation also requires a writable deployment filesystem and a long-lived Node.js process. The current PM2 configuration runs one Express instance and supports this model.
- **Webhook security**: Outbound webhooks are checked against private/loopback/metadata IP ranges (both syntax and resolved DNS) in `src/services/urlSafety.js`, with `redirect: 'manual'` to block redirect-based SSRF. Requests are signed with `X-ASTERLYTH-Signature: sha256=<hmac>`.
- **Dual DB compatibility**: `src/database/db.js` exposes the same async interface for both `better-sqlite3` and `mysql2`. If you add a new query or column, make sure you update both the SQLite and MariaDB branches and run `npm test`.
