module.exports = {
  version: 12,
  name: 'perf_indexes',
  async up(adapter) {
    const specs = [
      ['idx_verifications_site_gpu_hash', 'gpu_hash'],
      ['idx_verifications_site_cpu_hash', 'cpu_hash'],
      ['idx_verifications_site_env_hash', 'environment_hash'],
      ['idx_verifications_site_media_hash', 'media_capabilities_hash'],
      ['idx_verifications_site_webgl_caps', 'webgl_caps']
    ];

    if (adapter.dialect === 'mysql') {
      const indexes = await adapter.queryAll('SHOW INDEX FROM verifications');
      const idxNames = new Set(indexes.map(i => i.Key_name));
      for (const [name, col] of specs) {
        if (!idxNames.has(name)) {
          await adapter.exec(`CREATE INDEX ${name} ON verifications(site_id, ${col})`);
        }
      }
      return;
    }

    for (const [name, col] of specs) {
      await adapter.exec(`CREATE INDEX IF NOT EXISTS ${name} ON verifications(site_id, ${col})`);
    }
  }
};
