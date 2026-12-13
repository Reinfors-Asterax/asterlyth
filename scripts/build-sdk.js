const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const esbuild = require('esbuild');
const JavaScriptObfuscator = require('javascript-obfuscator');
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const { loadEnv } = require('../src/config/loadEnv');
const { loadConfig } = require('../src/config/runtimeConfig');
const {
  DEFAULT_ENVELOPE_SALT,
  DECOY_ENVELOPE_SALT,
  DECOY_POW_SALT,
  getEnvelopePublicKey
} = require('../src/config/telemetryKeys');
const { DEFAULT_STREAM_KEY } = require('../src/shared/vmEngine');

if (process.argv.includes('--production')) {
  process.env.NODE_ENV = 'production';
}

const rootDir = path.resolve(__dirname, '..');
loadEnv(rootDir);
const config = loadConfig();

if (config.isProduction && !String(process.env.ENVELOPE_PRIVATE_KEY || '').trim()) {
  console.error('[ASTERLYTH] Refusing to build SDK in production without ENVELOPE_PRIVATE_KEY set.');
  process.exit(1);
}

const entryFile = path.join(rootDir, 'src', 'sdk', 'asterlyth.js');
const defaultOutDir = path.join(rootDir, 'public', 'sdk');
const defaultManifestFile = path.join(rootDir, 'data', 'sdk-pool', 'pool-manifest.json');
const outDirArg = process.argv.find(value => value.startsWith('--out-dir='));
if (outDirArg !== undefined && !outDirArg.slice('--out-dir='.length)) {
  throw new Error('--out-dir must not be empty.');
}
const outDir = workerData?.asterlythBuildWorker
  ? path.resolve(workerData.outDir)
  : outDirArg
    ? path.resolve(rootDir, outDirArg.slice('--out-dir='.length))
  : defaultOutDir;
const poolDir = path.join(outDir, 'pool');
const stagingDir = path.join(outDir, '.pool-tmp');
const previousPoolDir = path.join(outDir, '.pool-old');
const buildLockFile = path.join(outDir, '.build.lock');
const BUILD_LOCK_STALE_MS = 30 * 60 * 1000;
const BUILD_CONCURRENCY = 2;
const envelopePublicKey = String(process.env.ENVELOPE_PRIVATE_KEY || '').trim()
  ? getEnvelopePublicKey()
  : '';
const SDK_TARGETS = {
  real: {
    signalVersion: '2',
    envelopeSalt: DEFAULT_ENVELOPE_SALT,
    envelopePublicKey,
    powSalt: ''
  },
  decoy: {
    signalVersion: '2d',
    envelopeSalt: DECOY_ENVELOPE_SALT,
    envelopePublicKey: '',
    powSalt: DECOY_POW_SALT
  }
};

function parsePoolSize() {
  const arg = process.argv.find(value => value.startsWith('--pool-size='));
  if (!arg) return 12;
  const size = Number(arg.slice('--pool-size='.length));
  if (!Number.isInteger(size) || size < 1 || size > 254) {
    throw new Error('--pool-size must be an integer between 1 and 254.');
  }
  return size;
}

function parseDecoyPoolSize(poolSize) {
  const arg = process.argv.find(value => value.startsWith('--decoy-pool-size='));
  if (!arg) return Math.min(3, poolSize);
  const size = Number(arg.slice('--decoy-pool-size='.length));
  if (!Number.isInteger(size) || size < 1 || size > poolSize) {
    throw new Error(`--decoy-pool-size must be an integer between 1 and ${poolSize}.`);
  }
  return size;
}

function resolveBuildSeed() {
  const seedArg = process.argv.find(value => value.startsWith('--seed='));
  const cliSeed = seedArg?.slice('--seed='.length);
  const envSeed = process.env.ASTERLYTH_BUILD_SEED;
  if (config.isProduction && (cliSeed !== undefined || envSeed !== undefined)) {
    throw new Error('Deterministic build seeds (--seed / ASTERLYTH_BUILD_SEED) are disallowed in production builds.');
  }
  if (cliSeed !== undefined && envSeed !== undefined && cliSeed !== envSeed) {
    throw new Error('--seed and ASTERLYTH_BUILD_SEED must match when both are provided.');
  }
  const value = cliSeed ?? envSeed ?? crypto.randomBytes(32).toString('hex');
  if (!value) throw new Error('Build seed must not be empty.');
  return {
    value,
    seed: crypto.createHash('sha256').update(`asterlyth-sdk-build:v1:${value}`, 'utf8').digest()
  };
}

function deriveBuildBytes(seed, label, length) {
  const chunks = [];
  let total = 0;
  for (let counter = 0; total < length; counter += 1) {
    const block = crypto.createHmac('sha256', seed)
      .update(`asterlyth-sdk-build:v1:${label}:${counter}`, 'utf8')
      .digest();
    chunks.push(block);
    total += block.length;
  }
  return Buffer.concat(chunks, total).subarray(0, length);
}

function deriveObfuscatorSeed(seed, label) {
  const value = deriveBuildBytes(seed, label, 4).readUInt32BE(0) & 0x7fffffff;
  return value || 1;
}

function withSeededMathRandom(seed, label, build) {
  let counter = 0;
  const originalRandom = Math.random;
  const originalObfuscate = JavaScriptObfuscator.obfuscate;
  Math.random = () => {
    const block = crypto.createHmac('sha256', seed)
      .update(`asterlyth-sdk-build:v1:math-random:${label}:${counter}`, 'utf8')
      .digest();
    counter += 1;
    return block.readUInt32BE(0) / 0x1_0000_0000;
  };
  JavaScriptObfuscator.obfuscate = (source, options = {}) => originalObfuscate(source, {
    ...options,
    seed: options.seed || deriveObfuscatorSeed(seed, `nested:${label}:${counter++}`)
  });
  try {
    return build();
  } finally {
    JavaScriptObfuscator.obfuscate = originalObfuscate;
    Math.random = originalRandom;
  }
}

function atomicWrite(filePath, contents) {
  const temporary = `${filePath}.tmp.${process.pid}`;
  fs.writeFileSync(temporary, contents);
  fs.renameSync(temporary, filePath);
}

function mutateObfuscatorRotationLoops(code) {
  return code.replace(/while\s*\(\s*!!\[\]\s*\)/g, 'for (;;)');
}

function buildPowWorkerCode(powSalt, seed, label) {
  const source = `self.onmessage=async(e)=>{const{challenge,difficulty,maxIterations}=e.data;const encoder=new TextEncoder;const fullBytes=Math.floor(difficulty/2);const hasOddNibble=difficulty%2===1;let counter=0;while(counter<maxIterations){const data=encoder.encode(challenge+':'+${JSON.stringify(powSalt)}+counter);const buf=await crypto.subtle.digest('SHA-256',data);const u8=new Uint8Array(buf);let match=true;for(let b=0;b<fullBytes;b++){if(u8[b]!==0){match=false;break;}}if(match&&hasOddNibble&&(u8[fullBytes]&0xF0)!==0)match=false;if(match){self.postMessage({solution:String(counter)});return;}counter++;}self.postMessage({solution:null});};`;
  const minified = esbuild.transformSync(source, { minify: true, target: 'es2018' }).code;
  return mutateObfuscatorRotationLoops(withSeededMathRandom(seed, `pow-worker:${label}`, () => JavaScriptObfuscator.obfuscate(minified, {
    compact: true,
    seed: deriveObfuscatorSeed(seed, `pow-worker:${label}`),
    stringArray: true,
    stringArrayEncoding: ['rc4'],
    stringArrayThreshold: 1,
    stringArrayWrappersCount: 2,
    stringArrayWrappersType: 'function',
    numbersToExpressions: false
  }).getObfuscatedCode()));
}

async function buildBundle(fileName, target, outFile, { slot, keyPartA, keyPartB, buildSeed }) {
  const powWorkerCode = buildPowWorkerCode(target.powSalt, buildSeed, fileName);
  const result = await esbuild.build({
    define: {
      __ASTERLYTH_SIGNAL_VERSION__: JSON.stringify(target.signalVersion),
      __ASTERLYTH_ENVELOPE_SALT__: JSON.stringify(target.envelopeSalt),
      __ASTERLYTH_ENVELOPE_PUBLIC_KEY__: JSON.stringify(target.envelopePublicKey),
      __ASTERLYTH_POW_SALT__: JSON.stringify(target.powSalt),
      __ASTERLYTH_BUILD_SLOT__: String(slot),
      __ASTERLYTH_KEY_A__: JSON.stringify(keyPartA),
      __ASTERLYTH_KEY_B__: JSON.stringify(''),
      __ASTERLYTH_BROWSER_VM__: 'true',
      __ASTERLYTH_POW_WORKER_CODE__: JSON.stringify(powWorkerCode)
    },
    entryPoints: [entryFile],
    bundle: true,
    minify: true,
    write: false,
    platform: 'browser',
    target: ['es2018'],
    legalComments: 'none'
  });

  const minifiedCode = result.outputFiles[0].text;
  const seed = deriveObfuscatorSeed(buildSeed, `bundle:${fileName}`);
  const obfuscated = withSeededMathRandom(buildSeed, `bundle:${fileName}`, () => JavaScriptObfuscator.obfuscate(minifiedCode, {
    compact: true,
    seed,
    identifierNamesGenerator: 'mangled-shuffled',
    stringArray: true,
    stringArrayEncoding: ['rc4'],
    stringArrayThreshold: 1,
    stringArrayIndexShift: true,
    stringArrayWrappersCount: 2,
    stringArrayWrappersType: 'function',
    stringArrayWrappersChainedCalls: false,
    stringArrayRotate: true,
    stringArrayShuffle: true,
    stringArrayCallsTransform: true,
    stringArrayCallsTransformThreshold: 0.35,
    splitStrings: true,
    splitStringsChunkLength: 12 + (slot % 5),
    numbersToExpressions: false,
    controlFlowFlattening: true,
    controlFlowFlatteningThreshold: 0.25 + ((slot % 4) * 0.05),
    domainLock: config.sdkDomainLock,
    debugProtection: false,
    selfDefending: false,
    deadCodeInjection: true,
    deadCodeInjectionThreshold: 0.05
  }));
  const code = mutateObfuscatorRotationLoops(obfuscated.getObfuscatedCode());
  atomicWrite(outFile, code);
  const minifiedBytes = Buffer.byteLength(minifiedCode, 'utf8');
  const outputBytes = Buffer.byteLength(code, 'utf8');
  const minifiedGzipBytes = zlib.gzipSync(minifiedCode).length;
  const outputGzipBytes = zlib.gzipSync(code).length;
  const outputKb = (outputBytes / 1024).toFixed(1);
  const minifiedKb = (minifiedBytes / 1024).toFixed(1);
  const outputGzipKb = (outputGzipBytes / 1024).toFixed(1);
  const minifiedGzipKb = (minifiedGzipBytes / 1024).toFixed(1);
  const expansionKb = ((outputBytes - minifiedBytes) / 1024).toFixed(1);
  console.log(
    `[ASTERLYTH] Built slot ${slot} ${fileName} (seed=${seed}) -> ${path.relative(rootDir, outFile)} ` +
    `(raw ${outputKb} KB; esbuild ${minifiedKb} KB + obfuscation ${expansionKb} KB; ` +
    `gzip ${outputGzipKb} KB; esbuild gzip ${minifiedGzipKb} KB)`
  );
  return code;
}

function acquireBuildLock() {
  const token = crypto.randomBytes(16).toString('hex');
  const createLock = () => {
    const fd = fs.openSync(buildLockFile, 'wx', 0o600);
    try {
      fs.writeFileSync(fd, token, 'utf8');
    } catch (error) {
      try {
        fs.unlinkSync(buildLockFile);
      } catch (cleanupError) {
        if (cleanupError.code !== 'ENOENT') {
          console.error('[ASTERLYTH] Unable to remove SDK build lock:', cleanupError.message);
        }
      }
      throw error;
    } finally {
      fs.closeSync(fd);
    }
  };

  try {
    createLock();
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    let stat;
    try {
      stat = fs.statSync(buildLockFile);
    } catch (statError) {
      if (statError.code === 'ENOENT') {
        createLock();
        return () => {
          try {
            if (fs.readFileSync(buildLockFile, 'utf8') === token) fs.unlinkSync(buildLockFile);
          } catch (cleanupError) {
            if (cleanupError.code !== 'ENOENT') {
              console.error('[ASTERLYTH] Unable to remove SDK build lock:', cleanupError.message);
            }
          }
        };
      }
      throw statError;
    }
    if (Date.now() - stat.mtimeMs <= BUILD_LOCK_STALE_MS) {
      throw new Error('Another SDK build is already in progress.');
    }
    fs.unlinkSync(buildLockFile);
    createLock();
  }

  return () => {
    try {
      if (fs.readFileSync(buildLockFile, 'utf8') === token) fs.unlinkSync(buildLockFile);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        console.error('[ASTERLYTH] Unable to remove SDK build lock:', error.message);
      }
    }
  };
}

async function buildPoolSlot({ slot, keyPartA, keyPartB, decoyPoolSize, buildSeed }) {
  const options = { slot, keyPartA, keyPartB, buildSeed };
  await buildBundle(
    `asterlyth-${slot}.js`,
    SDK_TARGETS.real,
    path.join(stagingDir, `asterlyth-${slot}.js`),
    options
  );
  if (slot < decoyPoolSize) {
    await buildBundle(
      `asterlyth-decoy-${slot}.js`,
      SDK_TARGETS.decoy,
      path.join(stagingDir, `asterlyth-decoy-${slot}.js`),
      options
    );
  }
}

function runWorkerPool(tasks, concurrency, workerOutDir) {
  if (tasks.length === 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    let completed = 0;
    let settled = false;
    const workerCount = Math.min(concurrency, tasks.length);
    const workerStates = [];

    const terminateWorkers = () => Promise.all(
      workerStates.map(({ worker }) => worker.terminate().catch(() => 0))
    );
    const fail = error => {
      if (settled) return;
      settled = true;
      terminateWorkers().finally(() => reject(error));
    };
    const dispatch = state => {
      const task = state.tasks[state.next];
      state.next += 1;
      if (task) state.worker.postMessage(task);
    };

    for (let index = 0; index < workerCount; index += 1) {
      const worker = new Worker(__filename, {
        workerData: { asterlythBuildWorker: true, outDir: workerOutDir }
      });
      const state = {
        worker,
        tasks: tasks.filter((_task, taskIndex) => taskIndex % workerCount === index),
        next: 0
      };
      workerStates.push(state);
      worker.on('message', result => {
        if (!result.ok) {
          fail(new Error(result.error));
          return;
        }
        completed += 1;
        if (completed === tasks.length) {
          settled = true;
          terminateWorkers().then(resolve, reject);
          return;
        }
        dispatch(state);
      });
      worker.on('error', fail);
      worker.on('exit', code => {
        if (!settled) fail(new Error(`SDK build worker exited unexpectedly with code ${code}.`));
      });
      dispatch(state);
    }
  });
}

async function buildSdk() {
  const { seed: buildSeed, value: buildSeedValue } = resolveBuildSeed();
  const poolSize = parsePoolSize();
  const decoyPoolSize = parseDecoyPoolSize(poolSize);
  const mode = String(process.env.SDK_BUILD_MODE || 'all').toLowerCase();
  if (!['all', 'real', 'decoy'].includes(mode)) throw new Error(`Unsupported SDK_BUILD_MODE: ${mode}`);
  fs.mkdirSync(outDir, { recursive: true });
  const releaseBuildLock = acquireBuildLock();
  try {
    if (!fs.existsSync(poolDir) && fs.existsSync(previousPoolDir)) {
      fs.renameSync(previousPoolDir, poolDir);
    } else {
      fs.rmSync(previousPoolDir, { recursive: true, force: true });
    }
    fs.rmSync(stagingDir, { recursive: true, force: true });
    fs.mkdirSync(stagingDir, { recursive: true });

    const slots = [];
    for (let slot = 0; slot < poolSize; slot += 1) {
      const keyPartA = deriveBuildBytes(buildSeed, `slot:${slot}:key-a`, 32).toString('hex');
      const keyPartB = deriveBuildBytes(buildSeed, `slot:${slot}:key-b`, 32).toString('hex');
      slots.push({
        slot,
        keyPartA,
        keyPartB,
        streamKey: crypto.createHash('sha256')
          .update(`${keyPartA}:${keyPartB}`)
          .digest('hex')
      });
    }
    await runWorkerPool(
      slots.map(({ slot, keyPartA, keyPartB }) => ({
        slot,
        keyPartA,
        keyPartB,
        decoyPoolSize,
        buildSeed
      })),
      BUILD_CONCURRENCY,
      outDir
    );

    const manifestJson = JSON.stringify({
      slots: slots.map(({ slot, streamKey, keyPartB }) => ({ slot, streamKey, keyPartB })),
      decoyPoolSize
    }, null, 2);
    if (outDir !== defaultOutDir) {
      atomicWrite(path.join(stagingDir, 'pool-manifest.json'), manifestJson);
    }

    const fallbackOptions = {
      slot: -1,
      keyPartA: DEFAULT_STREAM_KEY,
      keyPartB: '',
      buildSeed
    };
    if (mode !== 'decoy') {
      await buildBundle('asterlyth.js', SDK_TARGETS.real, path.join(outDir, 'asterlyth.js'), fallbackOptions);
    }
    if (mode !== 'real') {
      await buildBundle('asterlyth-decoy.js', SDK_TARGETS.decoy, path.join(outDir, 'asterlyth-decoy.js'), fallbackOptions);
    }

    if (fs.existsSync(poolDir)) fs.renameSync(poolDir, previousPoolDir);
    try {
      fs.renameSync(stagingDir, poolDir);
    } catch (error) {
      if (fs.existsSync(previousPoolDir)) fs.renameSync(previousPoolDir, poolDir);
      throw error;
    }

    if (outDir === defaultOutDir) {
      fs.mkdirSync(path.dirname(defaultManifestFile), { recursive: true });
      atomicWrite(defaultManifestFile, manifestJson);
    }

    fs.rmSync(previousPoolDir, { recursive: true, force: true });
    console.log(`[ASTERLYTH] Activated ${poolSize}-slot SDK VM pool with ${decoyPoolSize} decoys (${BUILD_CONCURRENCY} workers).`);
    console.log(`[ASTERLYTH] Build seed: ${buildSeedValue}`);
  } finally {
    releaseBuildLock();
  }
}

if (!isMainThread && workerData?.asterlythBuildWorker) {
  parentPort.on('message', task => {
    buildPoolSlot(task).then(
      () => parentPort.postMessage({ ok: true, slot: task.slot }),
      error => parentPort.postMessage({ ok: false, error: error.stack || error.message })
    );
  });
} else if (isMainThread) {
  buildSdk().catch(err => {
    console.error('[ASTERLYTH] SDK build failed:', err);
    process.exit(1);
  });
}
