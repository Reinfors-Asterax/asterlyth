const { spawn } = require('node:child_process');
const path = require('node:path');
require('../src/config/loadEnv').loadEnv();

const rootDir = path.resolve(__dirname, '..');
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const children = [
  spawn(process.execPath, ['--watch', 'src/index.js'], { cwd: rootDir, stdio: 'inherit' }),
  spawn(npmCmd, ['--prefix', 'web', 'run', 'dev'], { cwd: rootDir, stdio: 'inherit', shell: isWin })
];

let exiting = false;
function shutdown(code = 0) {
  if (exiting) return;
  exiting = true;
  for (const child of children) {
    if (child && child.pid && !child.killed) {
      try {
        if (isWin) {
          spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
        } else {
          child.kill('SIGTERM');
        }
      } catch {}
    }
  }
  setTimeout(() => process.exit(code), 200).unref();
}

for (const child of children) {
  child.on('exit', code => {
    if (!exiting && code && code !== 0) {
      shutdown(code);
    }
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
