const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const I18N_PATH = path.join(ROOT, 'web', 'src', 'lib', 'i18n.js');

function loadTranslations() {
  const src = fs.readFileSync(I18N_PATH, 'utf8');
  const marker = 'export const TRANSLATIONS =';
  const idx = src.indexOf(marker);
  assert.ok(idx !== -1, 'TRANSLATIONS export not found in web/src/lib/i18n.js');
  const objCode = src.slice(idx + marker.length).replace(/;\s*$/, '');
  return (new Function('return ' + objCode))();
}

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
    } else if (/\.(js|jsx)$/.test(entry.name) && full !== I18N_PATH) {
      files.push(full);
    }
  }
  return files;
}

const ARRAY_PROPS = new Set(['map', 'find', 'filter', 'slice', 'join', 'length', 'some', 'every']);

describe('i18n locale synchronization', () => {
  const translations = loadTranslations();
  const enFlat = flatten(translations.en);
  const enKeys = new Set(Object.keys(enFlat));

  it('every non-English locale has 100% key parity with en and no empty values', () => {
    const locales = Object.keys(translations).filter((k) => k !== 'en');
    assert.ok(locales.length > 0, 'Expected at least one non-English locale');

    for (const locale of locales) {
      const flat = flatten(translations[locale]);
      const keys = new Set(Object.keys(flat));

      const missing = [...enKeys].filter((k) => !keys.has(k));
      const extra = [...keys].filter((k) => !enKeys.has(k));

      assert.deepEqual(missing, [], `Locale "${locale}" is missing keys: ${missing.join(', ')}`);
      assert.deepEqual(extra, [], `Locale "${locale}" has extra keys: ${extra.join(', ')}`);

      for (const [k, v] of Object.entries(flat)) {
        if (typeof v === 'string') {
          assert.ok(v.trim().length > 0, `Locale "${locale}" has empty string for "${k}"`);
        }
      }
    }
  });

  it('all t.* references in web/src exist in TRANSLATIONS.en', () => {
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
          // Also allow object-level access like t.legal.terms
          const resolved = key.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), translations.en);
          if (resolved === undefined) {
            missingRefs.push(`${path.relative(ROOT, file)}: t.${m[1]}`);
          }
        }
      }
    }

    assert.deepEqual(missingRefs, [], `Missing translation keys:\n${missingRefs.join('\n')}`);
  });
});
