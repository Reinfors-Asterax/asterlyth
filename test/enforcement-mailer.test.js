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

test('mailer falls back to Brevo seamlessly on Resend 429 rate-limit without throwing', async () => {
  const calls = [];
  const origFetch = global.fetch;
  global.fetch = async (url, init) => {
    calls.push({ url, headers: init.headers, body: JSON.parse(init.body) });
    if (url === 'https://api.resend.com/emails') {
      return {
        ok: false,
        status: 429,
        text: async () => JSON.stringify({ name: 'daily_quota_exceeded', message: 'Daily email sending quota exceeded' })
      };
    }
    if (url === 'https://api.brevo.com/v3/smtp/email') {
      return {
        ok: true,
        status: 201,
        text: async () => JSON.stringify({ messageId: '<brevo-test-id>' })
      };
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  try {
    const mailer = createMailer({
      resendApiKey: 're_test_123',
      brevoApiKey: 'xkeysib_test_456',
      emailFrom: 'ASTERLYTH Security <security@asterax.xyz>'
    });

    const result = await mailer.sendEmailVerification({
      to: 'dev@example.com',
      name: 'Rizky',
      verifyUrl: 'https://asterlyth.asterax.xyz/verify?token=abc'
    });

    assert.equal(result.delivered, true);
    assert.equal(result.mode, 'brevo');
    assert.equal(calls.length, 2);

    assert.equal(calls[0].url, 'https://api.resend.com/emails');
    assert.equal(calls[0].body.from, 'ASTERLYTH Security <security@asterax.xyz>');

    assert.equal(calls[1].url, 'https://api.brevo.com/v3/smtp/email');
    assert.equal(calls[1].headers['api-key'], 'xkeysib_test_456');
    assert.deepEqual(calls[1].body.sender, { name: 'ASTERLYTH Security', email: 'security@asterax.xyz' });
    assert.deepEqual(calls[1].body.to, [{ email: 'dev@example.com' }]);
    assert.equal(calls[1].body.subject, calls[0].body.subject);
    assert.equal(calls[1].body.htmlContent, calls[0].body.html);
    assert.equal(calls[1].body.textContent, calls[0].body.text);
  } finally {
    global.fetch = origFetch;
  }
});

test('mailer does not fall back to Brevo on Resend 400/422 invalid recipient errors', async () => {
  const calls = [];
  const origFetch = global.fetch;
  global.fetch = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return {
      ok: false,
      status: 422,
      text: async () => JSON.stringify({ name: 'validation_error', message: 'Invalid recipient' })
    };
  };

  try {
    const mailer = createMailer({
      resendApiKey: 're_test_123',
      brevoApiKey: 'xkeysib_test_456',
      emailFrom: 'ASTERLYTH Security <security@asterax.xyz>'
    });

    const result = await mailer.sendPasswordReset({
      to: 'bad-recipient',
      name: 'Rizky',
      resetUrl: 'https://asterlyth.asterax.xyz/reset?token=xyz'
    });

    assert.equal(result.delivered, false);
    assert.equal(result.mode, 'resend_error');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.resend.com/emails');
  } finally {
    global.fetch = origFetch;
  }
});
