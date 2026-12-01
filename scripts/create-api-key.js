require('dotenv').config();
const { loadConfig } = require('../src/config/runtimeConfig');
const { createDatabase } = require('../src/database/db');

async function main() {
  const args = process.argv.slice(2);
  const siteName = args[0];
  const webhookUrl = args[1] || null;

  if (!siteName || siteName.trim().length < 2) {
    console.error('Usage: node scripts/create-api-key.js "<Site Name>" [webhookUrl]');
    process.exit(1);
  }

  const config = loadConfig();
  const db = createDatabase(config);
  const created = await db.createApiKey({ siteName: siteName.trim(), webhookUrl });
  await db.close();

  console.log('\nAsterlyth API Key Created:');
  console.log(JSON.stringify(created, null, 2));
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
