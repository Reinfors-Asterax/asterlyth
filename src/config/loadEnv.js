const fs = require('node:fs');
const path = require('node:path');
const dotenv = require('dotenv');

function loadEnv(rootDir = path.resolve(__dirname, '../..')) {
  for (const filename of ['.env.local', '.env']) {
    const filePath = path.join(rootDir, filename);
    if (fs.existsSync(filePath)) {
      dotenv.config({ path: filePath, quiet: true });
    }
  }
}

module.exports = {
  loadEnv
};
