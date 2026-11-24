#!/usr/bin/env node
// Downloads the latest Merged-IP.mmdb from NetworkCats/Merged-IP-Data during Vercel/CI builds.
// Uses vpnDetector's built-in SHA-256 + size + maxmind integrity verification, and falls back
// to the existing local file if GitHub is unreachable so builds never fail.

const fs = require('node:fs');
const { DEFAULT_DATABASE_PATH, updateMmdbIfNeeded } = require('../src/services/vpnDetector');

async function main() {
  if (String(process.env.SKIP_MMDB_DOWNLOAD || '').toLowerCase() === 'true') {
    console.log('[MMDB BUILD] SKIP_MMDB_DOWNLOAD=true, keeping existing file.');
    return;
  }

  try {
    const result = await updateMmdbIfNeeded({ databasePath: DEFAULT_DATABASE_PATH });
    if (result.updated) {
      console.log(`[MMDB BUILD] Updated Merged-IP.mmdb to release ${result.latest?.tag || 'latest'}.`);
    } else {
      console.log(`[MMDB BUILD] Merged-IP.mmdb is already up to date (${result.latest?.tag || 'current'}).`);
    }
  } catch (err) {
    if (fs.existsSync(DEFAULT_DATABASE_PATH)) {
      console.warn(`[MMDB BUILD] Could not fetch latest MMDB (${err.message}); keeping existing local file.`);
      return;
    }
    console.error(`[MMDB BUILD] Failed and no local Merged-IP.mmdb exists: ${err.message}`);
    process.exit(1);
  }
}

main();
