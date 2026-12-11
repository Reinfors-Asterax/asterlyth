require('dotenv').config();
const { loadConfig } = require('../src/config/runtimeConfig');
const { createDatabase } = require('../src/database/db');

const TABLES = ['api_keys', 'project_api_keys'];

async function main() {
  const args = new Set(process.argv.slice(2));
  const apply = args.has('--apply');
  const dryRun = !apply;

  const config = loadConfig();
  const db = createDatabase(config);

  try {
    let totalFound = 0;
    let totalScrubbed = 0;

    for (const table of TABLES) {
      const rows = await db.withTransaction((tx) =>
        tx.queryAll(
          `SELECT id, key_hash FROM ${table} WHERE key_hash IS NOT NULL AND api_key IS NOT NULL AND api_key NOT LIKE 'hashed:%'`
        )
      );
      totalFound += rows.length;
      console.log(`[${table}] Legacy plaintext rows with key_hash: ${rows.length}`);

      if (apply && rows.length > 0) {
        await db.withTransaction(async (tx) => {
          for (const row of rows) {
            const res = await tx.execute(
              `UPDATE ${table} SET api_key = ? WHERE id = ? AND key_hash IS NOT NULL`,
              [`hashed:${row.key_hash}`, row.id]
            );
            totalScrubbed += Number(res?.affectedRows || 0);
          }
        });
      }
    }

    if (dryRun) {
      console.log(`\nDry run complete. Found ${totalFound} legacy row(s). Re-run with --apply to scrub.`);
    } else {
      console.log(`\nScrub complete. Updated ${totalScrubbed} row(s).`);
    }
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
