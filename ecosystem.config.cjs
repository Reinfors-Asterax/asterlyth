module.exports = {
  apps: [
    {
      name: 'asterlyth',
      script: 'src/index.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      kill_timeout: 12000,
      env_production: {
        NODE_ENV: 'production'
      }
    },
    {
      name: 'asterlyth-sdk-rotator',
      script: 'scripts/build-sdk.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: false,
      watch: false,
      cron_restart: '0 */6 * * *',
      env_production: {
        NODE_ENV: 'production'
      }
    }
  ]
};
