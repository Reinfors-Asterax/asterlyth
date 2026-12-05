# ASTERLYTH

Standalone anti-bot, anti-alt, browser integrity, and VPN/proxy verification platform. Built with Node.js/Express, MariaDB or SQLite, and a React 19 + Tailwind v4 dashboard.

## What's Inside

- **Drop-in Widget (`/sdk/asterlyth.js`)**: Shadow DOM verification widget with a background WebWorker SHA-256 Proof-of-Work challenge, automation checks, and hardware/browser signal collection. No third-party CAPTCHA provider required.
- **Multi-Account / Alt Detection**: Per-project risk scoring across signed device cookies (`aa_device`), hardware fingerprints, GPU/CPU/environment/media hashes, and IP history.
- **VPN / Proxy / Datacenter Detection**: Queries the Asterax IP Intelligence API with optional ProxyCheck fallback.
- **Developer Dashboard (`/dashboard`)**: Manage multiple website projects, toggle and simulate protection rules, inspect audit logs, manage allowlists, test webhooks, and copy SDK snippets (including an AI prompt tab).
- **Hosted Verify Page (`/verify`)**: Optional standalone verification page with English and Bahasa Indonesia auto-detection.

## Project Structure

```text
api/
  index.js                     # Vercel serverless entry point (reuses Express app across warm invocations)
sdk/
  browser/asterlyth.js         # Client-side Shadow DOM widget + signal collector + WebWorker PoW
  node/index.js                # Server-side Node.js SDK (AsterlythClient)
src/
  index.js                     # Local / VPS HTTP server entry point
  config/runtimeConfig.js      # Env var parsing and defaults
  database/db.js               # Unified async DB layer (SQLite for local/tests, MariaDB/MySQL for prod)
  server/
    app.js                     # Express setup, rate limiting, security headers, SPA fallback
    routes/
      apiV1Routes.js           # Server-to-server API (/api/v1/siteverify, /sessions, /verify-token, /ip)
      gatewayRoutes.js         # Browser-facing challenge endpoints (/api/gateway/context, /verify)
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

## Local Setup

Requires **Node.js 22**.

```bash
# 1. Install backend and frontend dependencies
npm install
npm --prefix web install

# 2. Configure environment variables
cp .env.example .env
# Edit .env: set SESSION_SECRET, and set DB_TYPE=sqlite if you don't want to run MariaDB locally.

# 3. Build the React frontend (served by Express from web/dist)
npm run build:web

# 4. Start the server
npm run dev
```

For active frontend work, run `npm run dev` in one terminal and `npm run dev:web` in another (Vite proxies API calls or serves on its dev port).

## Self-hosted Deployment

Asterlyth can run on infrastructure you control. The Docker Compose setup uses SQLite in a persistent local volume and binds to `127.0.0.1` by default, so put your own HTTPS reverse proxy in front of it. Browser verification requests go to this instance, which stores and processes them locally.

```bash
cp .env.selfhost.example .env
# Replace SESSION_SECRET with: openssl rand -hex 32
docker compose up --build -d
```

Open `https://verify.example.com/dashboard` after configuring `WEB_URL` and your reverse proxy. Set `TRUST_PROXY` to the exact proxy IP or CIDR that reaches the container; do not use `true`. Keep `ALLOW_REGISTRATION=true` only while creating the first developer account, then set it to `false` and restart with `docker compose up -d`. Back up the Docker volume `asterlyth_data` securely; it contains account and verification records.

By default, project settings do not allow external IP lookups. Leave `ASTERAX_IP_API_KEY` and `PROXYCHECK_API_KEY` empty to avoid sending visitor IPs to those providers; VPN/proxy classification will then be unavailable unless you configure an approved IP intelligence source. If you enable an external provider or password-reset email, visitor IPs or account email addresses are sent to that provider. The supplied container image does not bundle an IP intelligence database.

If you want local IP intelligence, download the latest `Merged-IP.mmdb` from [NetworkCats/Merged-IP-Data releases](https://github.com/NetworkCats/Merged-IP-Data/releases/latest). The repository publishes the file as a GitHub release asset and updates it daily. Set `IP_MMDB_PATH=/app/data/Merged-IP.mmdb` in `.env`, start the service once to create its volume, then copy the file into that volume and restart:

```bash
curl --fail --location \
  https://github.com/NetworkCats/Merged-IP-Data/releases/latest/download/Merged-IP.mmdb \
  --output Merged-IP.mmdb
docker compose up -d
docker compose cp Merged-IP.mmdb asterlyth:/app/data/Merged-IP.mmdb
docker compose restart asterlyth
```

Download a fresh release asset periodically to keep the local database current. It is stored in the persistent data volume and does not require sending visitor IPs to an external lookup API.

For a developer-owned processing path, configure the SDK to use this self-hosted instance and have your own backend call its verification API. Keep API secrets on your server; never embed them in browser code.

### Back up and restore self-hosted data

Stop the service before copying the SQLite volume so the database and its WAL files are captured together. Find the volume name with `docker volume ls --filter label=com.docker.compose.volume=asterlyth_data`, then replace `<volume-name>` below with the listed name.

```bash
mkdir -p backups
docker compose stop asterlyth
docker run --rm -v <volume-name>:/data:ro -v "$PWD/backups:/backup" busybox \
  tar -czf /backup/asterlyth-backup.tar.gz -C /data .
docker compose start asterlyth
```

To restore, stop the service and extract a known-good archive into the same volume, then start the service and check `docker compose ps` for a healthy status:

```bash
docker compose stop asterlyth
docker run --rm -v <volume-name>:/data -v "$PWD/backups:/backup" busybox \
  tar -xzf /backup/asterlyth-backup.tar.gz -C /data
docker compose start asterlyth
docker compose ps
```

Take and verify a backup before upgrading with `docker compose up --build -d`. Keep backup archives outside the host running the service as well.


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

When the check completes, the widget injects a hidden `<input name="asterlyth-token" value="vtk_...">` into the form. For a self-hosted instance on a different domain, set `data-baseurl` to that instance and allow your website’s origin in the project settings. Verify and consume the one-time token on your backend:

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

## Notes for Contributors

- **Stateless tokens + DB replay protection**: Challenge nonces and `vtk_` tokens are HMAC-SHA256 signed so any serverless instance can verify them without sticky sessions. One-time consumption is enforced in both memory and the `consumed_tokens` DB table so replay fails across cold starts.
- **Vercel serverless**: `api/index.js` wraps the Express app and reuses it across warm invocations. `vercel.json` pins the function region to `sin1`.
- **Webhook security**: Outbound webhooks are checked against private/loopback/metadata IP ranges (both syntax and resolved DNS) in `src/services/urlSafety.js`, with `redirect: 'manual'` to block redirect-based SSRF. Requests are signed with `X-ASTERLYTH-Signature: sha256=<hmac>`.
- **Dual DB compatibility**: `src/database/db.js` exposes the same async interface for both `better-sqlite3` and `mysql2`. If you add a new query or column, make sure you update both the SQLite and MariaDB branches and run `npm test`.
