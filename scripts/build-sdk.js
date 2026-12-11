const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const esbuild = require('esbuild');
const JavaScriptObfuscator = require('javascript-obfuscator');
const { loadEnv } = require('../src/config/loadEnv');
const { loadConfig } = require('../src/config/runtimeConfig');

loadEnv();
const config = loadConfig();

const rootDir = path.resolve(__dirname, '..');
const entryFile = path.join(rootDir, 'src', 'sdk', 'asterlyth.js');
const outDir = path.join(rootDir, 'public', 'sdk');
const SIGNAL_VERSIONS = { real: '2', decoy: '2d' };

async function buildBundle(fileName, signalVersion) {
  const outFile = path.join(outDir, fileName);
  const result = await esbuild.build({
    define: { __ASTERLYTH_SIGNAL_VERSION__: JSON.stringify(signalVersion) },
    entryPoints: [entryFile],
    bundle: true,
    minify: true,
    write: false,
    platform: 'browser',
    target: ['es2018'],
    legalComments: 'none'
  });

  const seed = crypto.randomInt(1, 0x7fffffff);
  const bundledCode = result.outputFiles[0].text;
  const obfuscated = JavaScriptObfuscator.obfuscate(bundledCode, {
    compact: true,
    seed,
    identifierNamesGenerator: 'hexadecimal',
    stringArray: true,
    stringArrayEncoding: ['rc4'],
    stringArrayRotate: true,
    stringArrayShuffle: true,
    stringArrayCallsTransform: true,
    stringArrayCallsTransformThreshold: 0.5,
    splitStrings: true,
    splitStringsChunkLength: 8,
    numbersToExpressions: true,
    controlFlowFlattening: true,
    controlFlowFlatteningThreshold: 0.35,
    domainLock: config.sdkDomainLock,
    debugProtection: false,
    selfDefending: false,
    deadCodeInjection: false
  });

  const code = obfuscated.getObfuscatedCode();
  fs.mkdirSync(outDir, { recursive: true });
  const tmpFile = path.join(outDir, `${fileName}.tmp.${process.pid}`);
  fs.writeFileSync(tmpFile, code, 'utf8');
  fs.renameSync(tmpFile, outFile);
  const sizeKb = (Buffer.byteLength(code, 'utf8') / 1024).toFixed(1);
  console.log(`[ASTERLYTH] Built polymorphic SDK (seed=${seed}, domainLock=${config.sdkDomainLock.length}) -> public/sdk/${fileName} (${sizeKb} KB)`);
}

async function buildSdk() {
  const mode = String(process.env.SDK_BUILD_MODE || 'all').toLowerCase();
  if (mode !== 'decoy') await buildBundle('asterlyth.js', SIGNAL_VERSIONS.real);
  if (mode !== 'real') await buildBundle('asterlyth-decoy.js', SIGNAL_VERSIONS.decoy);
}

buildSdk().catch(err => {
  console.error('[ASTERLYTH] SDK build failed:', err);
  process.exit(1);
});
