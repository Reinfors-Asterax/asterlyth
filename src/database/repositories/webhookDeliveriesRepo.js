const crypto = require('crypto');

function mapRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    apiKeyId: row.api_key_id,
    event: row.event,
    webhookUrl: row.webhook_url,
    statusCode: row.status_code !== null && row.status_code !== undefined ? Number(row.status_code) : 0,
    latencyMs: row.latency_ms !== null && row.latency_ms !== undefined ? Number(row.latency_ms) : 0,
    success: Boolean(row.success),
    errorMessage: row.error_message || null,
    payloadJson: row.payload_json || '{}',
    createdAt: row.created_at
  };
}

function createWebhookDeliveriesRepo(db) {
  async function recordWebhookDelivery({
    apiKeyId,
    event = 'verification.completed',
    webhookUrl = '',
    statusCode = 0,
    latencyMs = 0,
    success = false,
    errorMessage = null,
    payloadJson = '{}',
    createdAt = new Date().toISOString()
  }) {
    if (!apiKeyId) return null;
    const id = `whd_${crypto.randomBytes(12).toString('hex')}`;
    await db.execute(
      `INSERT INTO webhook_deliveries
        (id, api_key_id, event, webhook_url, status_code, latency_ms, success, error_message, payload_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        apiKeyId,
        String(event || 'verification.completed').slice(0, 64),
        String(webhookUrl || '').slice(0, 512),
        Number.isFinite(Number(statusCode)) ? Number(statusCode) : 0,
        Number.isFinite(Number(latencyMs)) ? Math.max(0, Math.round(Number(latencyMs))) : 0,
        success ? 1 : 0,
        errorMessage ? String(errorMessage).slice(0, 1000) : null,
        typeof payloadJson === 'string' ? payloadJson : JSON.stringify(payloadJson || {}),
        createdAt
      ]
    );

    // Keep max 50 most recent deliveries per project (probabilistic ~10% prune to avoid write amplification)
    if (Math.random() < 0.1) {
      const rows = await db.queryAll(
        'SELECT id FROM webhook_deliveries WHERE api_key_id = ? ORDER BY created_at DESC LIMIT 500 OFFSET 50',
        [apiKeyId]
      );
      if (rows.length > 0) {
        const placeholders = rows.map(() => '?').join(', ');
        await db.execute(
          `DELETE FROM webhook_deliveries WHERE id IN (${placeholders})`,
          rows.map(r => r.id)
        );
      }
    }

    return {
      id,
      apiKeyId,
      event,
      webhookUrl,
      statusCode: Number(statusCode) || 0,
      latencyMs: Math.max(0, Math.round(Number(latencyMs) || 0)),
      success: Boolean(success),
      errorMessage: errorMessage || null,
      payloadJson: typeof payloadJson === 'string' ? payloadJson : JSON.stringify(payloadJson || {}),
      createdAt
    };
  }

  async function listWebhookDeliveries(apiKeyId, { limit = 50 } = {}) {
    const safeLimit = Math.max(1, Math.min(50, Number(limit) || 50));
    const rows = await db.queryAll(
      `SELECT id, api_key_id, event, webhook_url, status_code, latency_ms, success, error_message, payload_json, created_at
       FROM webhook_deliveries
       WHERE api_key_id = ?
       ORDER BY created_at DESC
       LIMIT ?`,
      [apiKeyId, safeLimit]
    );
    return rows.map(mapRow);
  }

  async function findWebhookDeliveryById(deliveryId, apiKeyId) {
    const row = await db.queryOne(
      `SELECT id, api_key_id, event, webhook_url, status_code, latency_ms, success, error_message, payload_json, created_at
       FROM webhook_deliveries
       WHERE id = ? AND api_key_id = ?`,
      [deliveryId, apiKeyId]
    );
    return mapRow(row);
  }

  return {
    recordWebhookDelivery,
    listWebhookDeliveries,
    findWebhookDeliveryById
  };
}

module.exports = {
  createWebhookDeliveriesRepo
};
