const test = require('node:test');
const assert = require('node:assert/strict');

const { TOS_ENFORCEMENT_REASONS, resolveEnforcementReason } = require('../src/config/enforcementReasons');
const { createMailer } = require('../src/services/mailer');

test('TOS_ENFORCEMENT_REASONS maps presets to synced Terms and Privacy anchors', () => {
  assert.ok(TOS_ENFORCEMENT_REASONS.length >= 5);
  const resolved = resolveEnforcementReason({
    reasonCode: 'multi_account_evasion',
    reason: '3 linked accounts detected'
  });
  assert.equal(resolved.reasonCode, 'multi_account_evasion');
  assert.equal(resolved.reason, '3 linked accounts detected');
  assert.equal(resolved.policyUrl, '/terms#allowed-use');
  assert.equal(resolved.policySection, 'Terms of Service — Allowed Use');
});

test('resolveEnforcementReason falls back to preset default detail when reason text is empty', () => {
  const resolved = resolveEnforcementReason({ reasonCode: 'user_erasure_request' });
  assert.equal(resolved.reasonCode, 'user_erasure_request');
  assert.match(resolved.reason, /User Data Erasure Request/);
  assert.equal(resolved.policyUrl, '/privacy#indonesia-compliance');
});

test('mailer renders branded 560px dark-mode-safe HTML templates for deletion, cancellation, and suspension', async () => {
  const sent = [];
  const origFetch = global.fetch;
  global.fetch = async (url, init) => {
    sent.push({ url, body: JSON.parse(init.body) });
    return { ok: true, status: 200, text: async () => '' };
  };

  try {
    const mailer = createMailer({
      resendApiKey: 're_test_123',
      baseUrl: 'https://asterlyth.asterax.xyz'
    });

    const scheduledAt = '2026-12-13T12:00:00.000Z';
    const delRes = await mailer.sendAccountDeletionNotice({
      to: 'dev@example.com',
      name: 'Rizky',
      scheduledAt,
      initiatedBy: 'admin',
      reason: 'Severe Policy Breach: Automated abuse',
      policyUrl: '/terms#operator-responsibility',
      policySection: 'Terms of Service — Operator Responsibility'
    });
    assert.equal(delRes.delivered, true);

    const cancelRes = await mailer.sendAccountDeletionCancelled({
      to: 'dev@example.com',
      name: 'Rizky'
    });
    assert.equal(cancelRes.delivered, true);

    const suspendRes = await mailer.sendAccountSuspendedNotice({
      to: 'dev@example.com',
      name: 'Rizky',
      reason: 'Acceptable Use / API Abuse: Rate limit bypass',
      policyUrl: '/terms#prohibited-use',
      policySection: 'Terms of Service — Prohibited Use'
    });
    assert.equal(suspendRes.delivered, true);

    assert.equal(sent.length, 3);

    const [delMail, cancelMail, suspendMail] = sent.map(s => s.body);
    for (const mail of [delMail, cancelMail, suspendMail]) {
      assert.match(mail.html, /max-width:\s*560px/);
      assert.match(mail.html, /ASTERLYTH/);
      assert.match(mail.html, /support@asterax\.xyz/);
      assert.match(mail.html, /https:\/\/asterlyth\.asterax\.xyz\/terms/);
      assert.match(mail.html, /https:\/\/asterlyth\.asterax\.xyz\/privacy/);
    }

    assert.match(delMail.html, /Deletion Scheduled/);
    assert.match(delMail.html, /Sun, 13 Dec 2026 12:00:00 GMT/);
    assert.match(delMail.html, /https:\/\/asterlyth\.asterax\.xyz\/terms#operator-responsibility/);

    assert.match(cancelMail.html, /Deletion Cancelled/);

    assert.match(suspendMail.html, /Account Suspended/);
    assert.match(suspendMail.html, /https:\/\/asterlyth\.asterax\.xyz\/terms#prohibited-use/);
  } finally {
    global.fetch = origFetch;
  }
});
