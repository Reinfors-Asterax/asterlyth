const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const I18N_INDEX_PATH = path.join(ROOT, 'web', 'src', 'lib', 'i18n', 'index.js');
const I18N_BARREL_PATH = path.join(ROOT, 'web', 'src', 'lib', 'i18n.js');

function flatten(obj, prefix = '') {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      Object.assign(out, flatten(v, p));
    } else {
      out[p] = v;
    }
  }
  return out;
}

function walkJsx(dir) {
  let files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files = files.concat(walkJsx(full));
    } else if (/\.(js|jsx)$/.test(entry.name) && full !== I18N_BARREL_PATH && !full.startsWith(path.join(ROOT, 'web', 'src', 'lib', 'i18n'))) {
      files.push(full);
    }
  }
  return files;
}

const ARRAY_PROPS = new Set(['map', 'find', 'filter', 'slice', 'join', 'length', 'some', 'every']);

describe('i18n locale synchronization', async () => {
  const { SUPPORTED_LOCALES, LOCALES, DEFAULT_LOCALE, getTranslations } = await import(pathToFileURL(I18N_INDEX_PATH).href);
  const canonical = LOCALES[DEFAULT_LOCALE];
  assert.ok(canonical, `Default locale "${DEFAULT_LOCALE}" not found in LOCALES`);
  const enFlat = flatten(canonical);
  const enKeys = new Set(Object.keys(enFlat));

  it('every locale in SUPPORTED_LOCALES has 100% key and array-length parity with en', () => {
    const nonDefault = SUPPORTED_LOCALES.filter(l => l.code !== DEFAULT_LOCALE);
    assert.ok(nonDefault.length > 0, 'Expected at least one non-default locale in SUPPORTED_LOCALES');

    for (const { code } of nonDefault) {
      const dict = LOCALES[code];
      assert.ok(dict, `Locale "${code}" in SUPPORTED_LOCALES is missing from LOCALES`);
      const flat = flatten(dict);
      const keys = new Set(Object.keys(flat));

      const missing = [...enKeys].filter(k => !keys.has(k));
      const extra = [...keys].filter(k => !enKeys.has(k));

      assert.deepEqual(missing, [], `Locale "${code}" is missing keys: ${missing.join(', ')}`);
      assert.deepEqual(extra, [], `Locale "${code}" has extra keys: ${extra.join(', ')}`);

      for (const [k, v] of Object.entries(flat)) {
        if (typeof v === 'string') {
          assert.ok(v.trim().length > 0, `Locale "${code}" has empty string for "${k}"`);
        } else if (Array.isArray(v)) {
          assert.ok(Array.isArray(enFlat[k]), `Expected "${k}" to be an array in "${DEFAULT_LOCALE}"`);
          assert.equal(v.length, enFlat[k].length, `Locale "${code}" array length mismatch for "${k}" (${v.length} vs ${enFlat[k].length})`);
        }
      }
    }
  });

  it('getTranslations falls back cleanly to default locale for unknown codes', () => {
    assert.equal(getTranslations('unknown_xx'), canonical);
    assert.equal(getTranslations(null), canonical);
    assert.equal(getTranslations('en'), canonical);
  });

  it('all t.* references in web/src exist in canonical en locale', () => {
    const missingRefs = [];
    const re = /\bt\.([a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)+)/g;

    for (const file of walkJsx(path.join(ROOT, 'web', 'src'))) {
      const content = fs.readFileSync(file, 'utf8');
      let m;
      while ((m = re.exec(content)) !== null) {
        const parts = m[1].split('.');
        const last = parts[parts.length - 1];
        const key = ARRAY_PROPS.has(last) ? parts.slice(0, -1).join('.') : m[1];
        if (!enKeys.has(key) && !(key in enFlat)) {
          const resolved = key.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), canonical);
          if (resolved === undefined) {
            missingRefs.push(`${path.relative(ROOT, file)}: t.${m[1]}`);
          }
        }
      }
    }

    assert.deepEqual(missingRefs, [], `Missing translation keys:\n${missingRefs.join('\n')}`);
  });
});
