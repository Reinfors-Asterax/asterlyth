const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const os = require('node:os');
const esbuild = require('esbuild');
const JavaScriptObfuscator = require('javascript-obfuscator');
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const { loadEnv } = require('../src/config/loadEnv');
const { loadConfig } = require('../src/config/runtimeConfig');
const { getEnvelopeSalt, DECOY_ENVELOPE_SALT, DECOY_POW_SALT } = require('../src/config/telemetryKeys');
const { DEFAULT_OPCODE_MAP, DEFAULT_STREAM_KEY } = require('../src/shared/vmEngine');

if (process.argv.includes('--production')) {
  process.env.NODE_ENV = 'production';
}

const rootDir = path.resolve(__dirname, '..');
loadEnv(rootDir);
const config = loadConfig();

if (config.isProduction && !String(process.env.ENVELOPE_SALT || '').trim()) {
  console.error('[ASTERLYTH] Refusing to build SDK in production without ENVELOPE_SALT set.');
  process.exit(1);
}

const entryFile = path.join(rootDir, 'src', 'sdk', 'asterlyth.js');
const outDir = path.join(rootDir, 'public', 'sdk');
const poolDir = path.join(outDir, 'pool');
const stagingDir = path.join(outDir, '.pool-tmp');
const previousPoolDir = path.join(outDir, '.pool-old');
const buildLockFile = path.join(outDir, '.build.lock');
const BUILD_LOCK_STALE_MS = 30 * 60 * 1000;
const BUILD_CONCURRENCY = Math.min(2, Math.max(1, os.cpus().length - 1));
const opcodeNames = [
  'LOAD_CONST',
  'LOAD_SIGNAL',
  'XOR_REG',
  'ADD_MOD',
  'ROTL_HEX',
  'CONCAT',
  'HASH_SHA256',
  'TAMPER_GATE',
  'RET'
];
const SDK_TARGETS = {
  real: {
    signalVersion: '2',
    envelopeSalt: getEnvelopeSalt(),
    powSalt: ''
  },
  decoy: {
    signalVersion: '2d',
    envelopeSalt: DECOY_ENVELOPE_SALT,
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

function createOpcodeMap() {
  const values = Array.from({ length: 254 }, (_value, index) => index + 1);
  for (let i = values.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [values[i], values[j]] = [values[j], values[i]];
  }
  return Object.fromEntries(opcodeNames.map((name, index) => [name, values[index]]));
}

function atomicWrite(filePath, contents) {
  const temporary = `${filePath}.tmp.${process.pid}`;
  fs.writeFileSync(temporary, contents);
  fs.renameSync(temporary, filePath);
}

async function buildBundle(fileName, target, outFile, { slot, opcodeMap, streamKey }) {
  const result = await esbuild.build({
    define: {
      __ASTERLYTH_SIGNAL_VERSION__: JSON.stringify(target.signalVersion),
      __ASTERLYTH_ENVELOPE_SALT__: JSON.stringify(target.envelopeSalt),
      __ASTERLYTH_POW_SALT__: JSON.stringify(target.powSalt),
      __ASTERLYTH_OPCODE_MAP__: JSON.stringify(opcodeMap),
      __ASTERLYTH_BUILD_SLOT__: String(slot),
      __ASTERLYTH_STREAM_KEY__: JSON.stringify(streamKey)
    },
    entryPoints: [entryFile],
    bundle: true,
    minify: true,
    write: false,
    platform: 'browser',
    target: ['es2018'],
    legalComments: 'none'
  });

  const seed = crypto.randomInt(1, 0x7fffffff);
  const obfuscated = JavaScriptObfuscator.obfuscate(result.outputFiles[0].text, {
    compact: true,
    seed,
    identifierNamesGenerator: 'hexadecimal',
    stringArray: true,
    stringArrayEncoding: ['base64'],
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
    deadCodeInjection: true,
    deadCodeInjectionThreshold: 0.15
  });
  const code = obfuscated.getObfuscatedCode();
  atomicWrite(outFile, code);
  const sizeKb = (Buffer.byteLength(code, 'utf8') / 1024).toFixed(1);
  console.log(`[ASTERLYTH] Built slot ${slot} ${fileName} (seed=${seed}) -> ${path.relative(rootDir, outFile)} (${sizeKb} KB)`);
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

async function buildPoolSlot({ slot, opcodeMap, streamKey, decoyPoolSize }) {
  const options = { slot, opcodeMap, streamKey };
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

function runWorkerPool(tasks, concurrency) {
  if (tasks.length === 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const workers = [];
    let nextTask = 0;
    let completed = 0;
    let settled = false;

    const terminateWorkers = () => Promise.all(
      workers.map(worker => worker.terminate().catch(() => 0))
    );
    const fail = error => {
      if (settled) return;
      settled = true;
      terminateWorkers().finally(() => reject(error));
    };
    const dispatch = worker => {
      const task = tasks[nextTask];
      nextTask += 1;
      if (task) worker.postMessage(task);
    };

    const workerCount = Math.min(concurrency, tasks.length);
    for (let index = 0; index < workerCount; index += 1) {
      const worker = new Worker(__filename, {
        workerData: { asterlythBuildWorker: true }
      });
      workers.push(worker);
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
        dispatch(worker);
      });
      worker.on('error', fail);
      worker.on('exit', code => {
        if (!settled) fail(new Error(`SDK build worker exited unexpectedly with code ${code}.`));
      });
      dispatch(worker);
    }
  });
}

async function buildSdk() {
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
      slots.push({
        slot,
        opcodeMap: createOpcodeMap(),
        streamKey: crypto.randomBytes(32).toString('hex')
      });
    }
    await runWorkerPool(
      slots.map(({ slot, opcodeMap, streamKey }) => ({
        slot,
        opcodeMap,
        streamKey,
        decoyPoolSize
      })),
      BUILD_CONCURRENCY
    );

    fs.writeFileSync(
      path.join(stagingDir, 'pool-manifest.json'),
      JSON.stringify({ slots, decoyPoolSize }, null, 2),
      'utf8'
    );

    const fallbackOptions = {
      slot: -1,
      opcodeMap: DEFAULT_OPCODE_MAP,
      streamKey: DEFAULT_STREAM_KEY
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

    fs.rmSync(previousPoolDir, { recursive: true, force: true });
    console.log(`[ASTERLYTH] Activated ${poolSize}-slot SDK VM pool with ${decoyPoolSize} decoys (${BUILD_CONCURRENCY} workers).`);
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
