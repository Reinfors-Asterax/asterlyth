const net = require('node:net');

function parseBoolean(name, fallback = false) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  if (/^(true|1|yes)$/i.test(raw)) return true;
  if (/^(false|0|no)$/i.test(raw)) return false;
  throw new Error(`${name} must be true or false.`);
}

function parseNumber(name, fallback, { min = -Infinity, max = Infinity } = {}) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(`${name} must be a number between ${min} and ${max}.`);
  }
  return value;
}

function parseUrl(name, fallback = '') {
  const value = String(process.env[name] || fallback)
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .trim()
    .replace(/\/$/, '');
  if (!value) return '';
  try {
    const parsed = new URL(value);
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('protocol');
    return parsed.origin + parsed.pathname.replace(/\/$/, '');
  } catch {
    throw new Error(`${name} must be a valid HTTP(S) URL.`);
  }
}

function parseTrustProxy(value = process.env.TRUST_PROXY) {
  const raw = String(value || '').trim();
  if (!raw) return process.env.VERCEL === '1' ? 1 : false;
  if (/^(false|0|no)$/i.test(raw)) return false;
  if (/^(true|\*|yes)$/i.test(raw)) {
    throw new Error('TRUST_PROXY must not trust all proxies. Use loopback, hop count (1-5), IP, or CIDR.');
  }
  if (['loopback', 'linklocal', 'uniquelocal'].includes(raw.toLowerCase())) return raw.toLowerCase();
  if (/^[1-5]$/.test(raw)) return Number(raw);
  const addresses = raw.split(',').map(item => item.trim()).filter(Boolean);
  if (!addresses.length || addresses.some(item => {
    const [address, prefix] = item.split('/');
    const family = net.isIP(address);
    if (!family) return true;
    if (prefix === undefined) return false;
    const bits = Number(prefix);
    return !Number.isInteger(bits) || bits < 0 || bits > (family === 4 ? 32 : 128);
  })) {
    throw new Error('TRUST_PROXY must be a hop count (1-5), loopback, or valid IP/CIDR list.');
  }
  return addresses.join(', ');
}

function parseAdminPortalPath(value = process.env.ADMIN_PORTAL_PATH) {
  const raw = String(value || '/_asterlyth-ops').trim().replace(/\/+$/, '');
  const normalized = raw.startsWith('/') ? raw : `/${raw}`;
  if (!/^\/[a-zA-Z0-9/_-]{3,80}$/.test(normalized)) {
    throw new Error('ADMIN_PORTAL_PATH must be a valid path (3-80 chars: letters, numbers, -, _, /).');
  }
  const reserved = ['/', '/dashboard', '/login', '/signup', '/docs', '/security', '/verify', '/privacy', '/terms', '/api', '/sdk', '/assets', '/health'];
  if (reserved.some(prefix => normalized === prefix || normalized.startsWith(`${prefix}/`))) {
    throw new Error('ADMIN_PORTAL_PATH must not conflict with public application routes.');
  }
  return normalized;
}

function loadConfig() {
  const mode = String(process.env.NODE_ENV || 'development').toLowerCase();
  const isProduction = mode === 'production';
  const port = parseNumber('PORT', 3000, { min: 1, max: 65535 });
  const webUrl = parseUrl('WEB_URL', `http://localhost:${port}`);
  const powDifficulty = parseNumber('POW_DIFFICULTY', 4, { min: 1, max: 6 });

  const rawSessionSecret = String(process.env.SESSION_SECRET || '').trim();
  if (isProduction) {
    if (!rawSessionSecret) {
      throw new Error('SESSION_SECRET is required in production.');
    }
    if (rawSessionSecret.length < 32 || /change-me|placeholder|default|secret123/i.test(rawSessionSecret)) {
      throw new Error('SESSION_SECRET must be a strong random secret (at least 32 characters) in production.');
    }
  }

  const dbType = String(process.env.DB_TYPE || (process.env.DB_HOST ? 'mariadb' : 'sqlite')).toLowerCase();
  if (!['sqlite', 'mysql', 'mariadb'].includes(dbType)) {
    throw new Error('DB_TYPE must be sqlite, mysql, or mariadb.');
  }
  const dbHost = String(process.env.DB_HOST || '127.0.0.1').trim();
  const dbSsl = parseBoolean('DB_SSL', false);
  const isLoopbackDb = ['localhost', '127.0.0.1', '::1'].includes(dbHost.toLowerCase());
  if (isProduction && dbType !== 'sqlite' && !isLoopbackDb && !dbSsl) {
    throw new Error('DB_SSL=true is required for remote MySQL/MariaDB connections in production.');
  }

  const rawAdminSecret = String(process.env.ADMIN_SECRET || '').trim();
  if (isProduction && rawAdminSecret) {
    if (rawAdminSecret.length < 32 || /change-me|placeholder|default|secret123/i.test(rawAdminSecret)) {
      throw new Error('ADMIN_SECRET must be a strong random secret (at least 32 characters) in production.');
    }
  }
  const cronSecret = String(process.env.CRON_SECRET || '').trim();
  if (isProduction && !cronSecret) {
    console.warn('[ASTERLYTH] CRON_SECRET is not set in production; cron endpoints will be disabled.');
  }
  const edgeFingerprintSecret = String(process.env.EDGE_FINGERPRINT_SECRET || '').trim();
  const rateLimitStore = String(process.env.RATE_LIMIT_STORE || 'auto').trim().toLowerCase();
  if (!['auto', 'memory', 'db'].includes(rateLimitStore)) {
    throw new Error('RATE_LIMIT_STORE must be auto, memory, or db.');
  }
  const sdkDomainLock = String(process.env.SDK_DOMAIN_LOCK || '')
    .split(',')
    .map(d => d.trim())
    .filter(Boolean);

  return Object.freeze({
    mode,
    isProduction,
    port,
    webUrl,
    powDifficulty,
    dbType,
    dbPath: process.env.DB_PATH || './data/asterlyth.sqlite',
    dbHost,
    dbPort: parseNumber('DB_PORT', 3306, { min: 1, max: 65535 }),
    dbUser: process.env.DB_USER || 'root',
    dbPassword: process.env.DB_PASSWORD || '',
    dbName: process.env.DB_NAME || 'asterlyth',
    dbSsl,
    dbSslCa: String(process.env.DB_SSL_CA || '').trim(),
    dbSslCaBase64: String(process.env.DB_SSL_CA_BASE64 || '').trim(),
    dbConnectionLimit: parseNumber('DB_CONNECTION_LIMIT', 10, { min: 1, max: 100 }),
    trustProxy: parseTrustProxy(),
    sessionSecret: process.env.SESSION_SECRET || '',
    adminSecret: process.env.ADMIN_SECRET || '',
    superadminEmail: String(process.env.SUPERADMIN_EMAIL || '').trim().toLowerCase(),
    adminPortalPath: parseAdminPortalPath(),
    resendApiKey: String(process.env.RESEND_API_KEY || '').trim(),
    brevoApiKey: String(process.env.BREVO_API_KEY || '').trim(),
    emailFrom: String(process.env.EMAIL_FROM || '').trim(),
    allowRegistration: parseBoolean('ALLOW_REGISTRATION', true),
    asteraxIpApiUrl: String(process.env.ASTERAX_IP_API_URL || '').trim() ? parseUrl('ASTERAX_IP_API_URL') : '',
    asteraxIpApiKey: String(process.env.ASTERAX_IP_API_KEY || '').trim(),
    cronSecret,
    edgeFingerprintSecret,
    rateLimitStore,
    sdkDomainLock
  });
}

module.exports = {
  parseBoolean,
  parseNumber,
  parseUrl,
  parseTrustProxy,
  parseAdminPortalPath,
  loadConfig
};
