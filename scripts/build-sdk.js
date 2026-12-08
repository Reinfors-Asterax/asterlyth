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
const outFile = path.join(outDir, 'asterlyth.js');

async function buildSdk() {
  const result = await esbuild.build({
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
    controlFlowFlattening: true,
    controlFlowFlatteningThreshold: 0.35,
    domainLock: config.sdkDomainLock,
    debugProtection: false,
    selfDefending: false,
    deadCodeInjection: false
  });

  const code = obfuscated.getObfuscatedCode();
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outFile, code, 'utf8');
  const sizeKb = (Buffer.byteLength(code, 'utf8') / 1024).toFixed(1);
  console.log(`[ASTERLYTH] Built polymorphic SDK (seed=${seed}, domainLock=${config.sdkDomainLock.length}) -> public/sdk/asterlyth.js (${sizeKb} KB)`);
}

buildSdk().catch(err => {
  console.error('[ASTERLYTH] SDK build failed:', err);
  process.exit(1);
});
