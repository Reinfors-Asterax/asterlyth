const test = require('node:test');
const assert = require('node:assert/strict');
const { createDatabase } = require('../src/database/db');

test('verification listing supports cursor pagination and keeps offset pagination compatible', async () => {
  const db = createDatabase(':memory:');
  try {
    await db.ready;
    for (let index = 1; index <= 5; index += 1) {
      await db.recordVerification({
        siteId: 'site-1',
        userId: `user-${index}`,
        ipAddress: '127.0.0.1',
        deviceFingerprint: `fp-${index}`,
        status: 'passed'
      });
    }

    const firstPage = await db.listVerifications('site-1', { limit: 2 });
    const nextPage = await db.listVerifications('site-1', {
      limit: 2,
      beforeId: firstPage[firstPage.length - 1].id
    });
    const offsetPage = await db.listVerifications('site-1', { limit: 2, offset: 2 });

    assert.deepEqual(firstPage.map(row => row.user_id), ['user-5', 'user-4']);
    assert.deepEqual(nextPage.map(row => row.user_id), ['user-3', 'user-2']);
    assert.deepEqual(offsetPage.map(row => row.user_id), ['user-3', 'user-2']);
  } finally {
    db.close();
  }
});

test('rate limit buckets increment atomically and reset after their window', async () => {
  const db = createDatabase(':memory:');
  try {
    await db.ready;
    const now = 1_800_000_000_000;
    const buckets = await Promise.all(
      Array.from({ length: 12 }, () => db.consumeRateLimit('a'.repeat(64), now, 60_000))
    );
    assert.equal(Math.max(...buckets.map(bucket => bucket.request_count)), 12);

    const resetBucket = await db.consumeRateLimit('a'.repeat(64), now + 60_001, 60_000);
    assert.equal(resetBucket.request_count, 1);
    assert.equal(resetBucket.reset_at, now + 120_001);
  } finally {
    db.close();
  }
});
