function parseSender(fromHeader) {
  const raw = String(fromHeader || '').trim();
  const match = raw.match(/^(.*?)\s*<([^<>]+)>$/);
  if (match) {
    const name = match[1].trim().replace(/^["']|["']$/g, '');
    const email = match[2].trim();
    return name ? { name, email } : { email };
  }
  return { email: raw };
}

function isResendFallbackEligible(status, errText) {
  if (status === 429) return true;
  if (status >= 500 && status < 600) return true;
  return /daily_quota_exceeded|monthly_quota_exceeded/i.test(String(errText || ''));
}

function createMailer({ resendApiKey = '', brevoApiKey = '', emailFrom = '', baseUrl = '' } = {}) {
  const apiKey = String(resendApiKey || '').trim();
  const brevoKey = String(brevoApiKey || '').trim();
  const from = String(emailFrom || 'ASTERLYTH Security <onboarding@resend.dev>').trim();
  const brevoSender = parseSender(from);
  const publicBaseUrl = String(baseUrl || process.env.PUBLIC_BASE_URL || 'https://asterlyth.asterax.xyz').replace(/\/+$/, '');

  async function sendViaBrevo({ recipient, subject, html, text }) {
    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoKey,
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({
          sender: brevoSender,
          to: [{ email: recipient }],
          subject,
          htmlContent: html,
          textContent: text
        }),
        signal: AbortSignal.timeout(10_000)
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        console.error(`[ASTERLYTH Mailer] Brevo API error (${res.status}):`, errText);
        return { delivered: false, mode: 'brevo_error' };
      }

      console.log(`[ASTERLYTH Mailer] Delivered via Brevo -> ${recipient}`);
      return { delivered: true, mode: 'brevo' };
    } catch (err) {
      console.error('[ASTERLYTH Mailer] Brevo network error:', err?.message || err);
      return { delivered: false, mode: 'brevo_error' };
    }
  }

  async function sendEmail({ to, subject, html, text, consoleNote }) {
    const recipient = String(to || '').trim();
    if (!recipient) return { delivered: false, mode: 'noop' };

    if (!apiKey && !brevoKey) {
      console.log(`[ASTERLYTH Mailer] RESEND_API_KEY not set. ${consoleNote || subject} -> ${recipient}`);
      return { delivered: false, mode: 'console' };
    }

    if (apiKey) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from,
            to: [recipient],
            subject,
            html,
            text
          }),
          signal: AbortSignal.timeout(10_000)
        });

        if (res.ok) {
          console.log(`[ASTERLYTH Mailer] Delivered via Resend -> ${recipient}`);
          return { delivered: true, mode: 'resend' };
        }

        const errText = await res.text().catch(() => '');
        console.error(`[ASTERLYTH Mailer] Resend API error (${res.status}):`, errText);

        if (brevoKey && isResendFallbackEligible(res.status, errText)) {
          return sendViaBrevo({ recipient, subject, html, text });
        }

        return { delivered: false, mode: 'resend_error' };
      } catch (err) {
        console.error('[ASTERLYTH Mailer] Resend network error:', err?.message || err);
        if (brevoKey) {
          return sendViaBrevo({ recipient, subject, html, text });
        }
        return { delivered: false, mode: 'resend_error' };
      }
    }

    return sendViaBrevo({ recipient, subject, html, text });
  }

  function escapeHtml(val) {
    return String(val || '').replace(/[<>&"]/g, ch => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[ch]));
  }

  function resolvePolicyLink(policyUrl) {
    const raw = String(policyUrl || '').trim();
    if (!raw) return `${publicBaseUrl}/terms`;
    if (/^https?:\/\//i.test(raw)) return raw;
    return `${publicBaseUrl}${raw.startsWith('/') ? '' : '/'}${raw}`;
  }

  function renderBrandedCard({
    badgeText,
    badgeBg,
    badgeColor,
    badgeBorder,
    title,
    bodyHtml,
    scheduledUtc = '',
    reason = '',
    policyUrl = '',
    policySection = '',
    actionUrl = '',
    actionLabel = '',
    footerNote = ''
  }) {
    const termsUrl = `${publicBaseUrl}/terms`;
    const privacyUrl = `${publicBaseUrl}/privacy`;
    const resolvedPolicyUrl = resolvePolicyLink(policyUrl);
    const safePolicySection = escapeHtml(policySection || 'Terms of Service & Privacy Policy');

    const scheduleHtml = scheduledUtc
      ? `<div style="margin: 0 0 16px; padding: 12px 14px; background-color: #f7f4ee; border: 1px solid #e5dfd3; border-radius: 8px; font-size: 13px; color: #1c1814;">
          <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #635b50; margin-bottom: 4px;">Scheduled Deletion (UTC)</div>
          <div style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-weight: 600;">${escapeHtml(scheduledUtc)}</div>
        </div>`
      : '';

    const reasonHtml = reason
      ? `<div style="margin: 0 0 16px; padding: 14px; background-color: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; font-size: 13px; line-height: 1.5; color: #7f1d1d;">
          <div style="font-weight: 600; margin-bottom: 4px;">Reason</div>
          <div>${escapeHtml(reason)}</div>
          <div style="margin-top: 8px; font-size: 12px;">
            Policy reference: <a href="${escapeHtml(resolvedPolicyUrl)}" style="color: #991b1b; text-decoration: underline;">${safePolicySection}</a>
          </div>
        </div>`
      : '';

    const actionHtml = actionUrl && actionLabel
      ? `<p style="margin: 0 0 20px;"><a href="${escapeHtml(actionUrl)}" style="display: inline-block; padding: 10px 18px; background-color: #1c1814; color: #ffffff; text-decoration: none; border-radius: 8px; font-size: 14px; font-weight: 600;">${escapeHtml(actionLabel)}</a></p>`
      : '';

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
</head>
<body style="margin: 0; padding: 24px 12px; background-color: #f4f1ea; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1c1814;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5dfd3; border-radius: 12px; overflow: hidden;">
    <tr>
      <td style="padding: 20px 24px; border-bottom: 1px solid #ece7dd; background-color: #faf8f4;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td style="font-size: 15px; font-weight: 700; letter-spacing: 0.04em; color: #1c1814;">ASTERLYTH</td>
            <td align="right">
              <span style="display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 600; background-color: ${badgeBg}; color: ${badgeColor}; border: 1px solid ${badgeBorder};">${escapeHtml(badgeText)}</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding: 24px;">
        <h2 style="margin: 0 0 12px; font-size: 19px; line-height: 1.3; color: #1c1814;">${escapeHtml(title)}</h2>
        ${bodyHtml}
        ${scheduleHtml}
        ${reasonHtml}
        ${actionHtml}
        ${footerNote ? `<p style="margin: 0; font-size: 13px; line-height: 1.5; color: #574f45;">${escapeHtml(footerNote)}</p>` : ''}
      </td>
    </tr>
    <tr>
      <td style="padding: 16px 24px; border-top: 1px solid #ece7dd; background-color: #faf8f4; font-size: 12px; line-height: 1.5; color: #635b50;">
        <div>Need help? Contact <a href="mailto:support@asterax.xyz" style="color: #156946; text-decoration: underline;">support@asterax.xyz</a></div>
        <div style="margin-top: 6px;">
          <a href="${escapeHtml(termsUrl)}" style="color: #635b50; text-decoration: underline;">Terms of Service</a>
          &nbsp;&middot;&nbsp;
          <a href="${escapeHtml(privacyUrl)}" style="color: #635b50; text-decoration: underline;">Privacy Policy</a>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`;
  }

  async function sendEmailVerification({ to, name, verifyUrl }) {
    const recipient = String(to || '').trim();
    if (!recipient || !verifyUrl) return { delivered: false, mode: 'noop' };

    const safeName = escapeHtml(name || 'Developer');
    const html = renderBrandedCard({
      badgeText: 'Email Verification',
      badgeBg: '#ecfdf3',
      badgeColor: '#156946',
      badgeBorder: '#abefc6',
      title: 'Verify your ASTERLYTH email address',
      bodyHtml: `<p style="margin: 0 0 12px; font-size: 14px; line-height: 1.5; color: #3f3a34;">Hi ${safeName},</p><p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #3f3a34;">Confirm your email address to activate project and API key creation in your ASTERLYTH developer dashboard.</p><p style="margin: 0 0 16px; font-size: 12px; color: #635b50; word-break: break-all;">Or copy this link: ${escapeHtml(verifyUrl)}</p>`,
      actionUrl: verifyUrl,
      actionLabel: 'Verify Email Address',
      footerNote: 'This verification link expires in 24 hours. If you did not create an ASTERLYTH account, you can safely ignore this email.'
    });

    return sendEmail({
      to: recipient,
      subject: 'Verify your ASTERLYTH email address',
      html,
      text: `Hi ${name || 'Developer'},\n\nVerify your ASTERLYTH email address (expires in 24 hours):\n${verifyUrl}\n\nIf you did not create an account, you can safely ignore this email.`,
      consoleNote: `Email verification link: ${verifyUrl}`
    });
  }

  async function sendPasswordReset({ to, name, resetUrl }) {
    const recipient = String(to || '').trim();
    if (!recipient || !resetUrl) return { delivered: false, mode: 'noop' };

    const safeName = escapeHtml(name || 'Developer');
    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #171717;">
        <h2 style="margin: 0 0 12px; font-size: 18px;">Reset your ASTERLYTH password</h2>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #525252;">
          Hi ${safeName}, we received a request to reset the password for your ASTERLYTH account.
        </p>
        <p style="margin: 0 0 20px;">
          <a href="${escapeHtml(resetUrl)}" style="display: inline-block; padding: 10px 18px; background: #171717; color: #ffffff; text-decoration: none; border-radius: 8px; font-size: 14px; font-weight: 600;">
            Reset Password
          </a>
        </p>
        <p style="margin: 0 0 8px; font-size: 12px; color: #737373;">
          This link expires in 20 minutes and can only be used once. If you didn&apos;t request this, you can safely ignore this email.
        </p>
        <p style="margin: 0; font-size: 11px; color: #a3a3a3; word-break: break-all;">${escapeHtml(resetUrl)}</p>
      </div>
    `;

    return sendEmail({
      to: recipient,
      subject: 'Reset your ASTERLYTH password',
      html,
      text: `Hi ${safeName},\n\nReset your ASTERLYTH password (expires in 20 minutes):\n${resetUrl}\n\nIf you didn't request this, you can ignore this email.`,
      consoleNote: `Password reset link: ${resetUrl}`
    });
  }

  async function sendAccountDeletionNotice({
    to,
    name,
    scheduledAt,
    initiatedBy = 'user',
    reason = '',
    policyUrl = '',
    policySection = '',
    dashboardUrl = ''
  }) {
    const recipient = String(to || '').trim();
    if (!recipient || !scheduledAt) return { delivered: false, mode: 'noop' };

    const isAdmin = initiatedBy === 'admin';
    const safeName = escapeHtml(name || 'Developer');
    const formattedDate = new Date(scheduledAt).toUTCString();
    const subject = isAdmin
      ? 'Important: Your ASTERLYTH account is scheduled for permanent deletion'
      : 'Your ASTERLYTH account deletion is scheduled (7-day grace period)';

    const intro = isAdmin
      ? `An administrator has scheduled your ASTERLYTH account for permanent deletion in 7 days. This deletion cannot be cancelled from your profile.`
      : `You requested permanent deletion of your ASTERLYTH account. Your account and all associated projects, API keys, and verification logs will be permanently deleted in 7 days.`;

    const footerNote = isAdmin
      ? 'If you believe this was made in error, please contact support before the scheduled deletion date.'
      : 'Changed your mind? Sign in to your ASTERLYTH dashboard and cancel the deletion from Account Settings before the scheduled date.';

    const html = renderBrandedCard({
      badgeText: 'Deletion Scheduled',
      badgeBg: '#fef2f2',
      badgeColor: '#991b1b',
      badgeBorder: '#fecaca',
      title: 'Account Deletion Scheduled',
      bodyHtml: `<p style="margin: 0 0 12px; font-size: 14px; line-height: 1.5; color: #3f3a34;">Hi ${safeName},</p><p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #3f3a34;">${intro}</p>`,
      scheduledUtc: formattedDate,
      reason,
      policyUrl: policyUrl || (isAdmin ? '/terms#prohibited-use' : '/privacy#indonesia-compliance'),
      policySection: policySection || (isAdmin ? 'Terms of Service — Prohibited Use' : 'Privacy Policy — Data Rights & Erasure'),
      actionUrl: !isAdmin ? dashboardUrl : '',
      actionLabel: !isAdmin ? 'Manage or Cancel in Dashboard' : '',
      footerNote
    });

    const text = [
      `Hi ${name || 'Developer'},`,
      '',
      isAdmin
        ? `An administrator has scheduled your ASTERLYTH account for permanent deletion on ${formattedDate} (in 7 days). This action cannot be cancelled from your profile.`
        : `You requested permanent deletion of your ASTERLYTH account. It will be permanently deleted on ${formattedDate} (in 7 days).`,
      reason ? `Reason: ${reason}` : '',
      policyUrl ? `Policy: ${resolvePolicyLink(policyUrl)}` : '',
      !isAdmin && dashboardUrl ? `Cancel anytime before then: ${dashboardUrl}` : '',
      '',
      footerNote,
      'Support: support@asterax.xyz'
    ].filter(Boolean).join('\n');

    return sendEmail({
      to: recipient,
      subject,
      html,
      text,
      consoleNote: `Account deletion notice (${initiatedBy}) scheduled for ${formattedDate}`
    });
  }

  async function sendAccountDeletionCancelled({ to, name }) {
    const recipient = String(to || '').trim();
    if (!recipient) return { delivered: false, mode: 'noop' };

    const safeName = escapeHtml(name || 'Developer');
    const html = renderBrandedCard({
      badgeText: 'Deletion Cancelled',
      badgeBg: '#ecfdf3',
      badgeColor: '#156946',
      badgeBorder: '#abefc6',
      title: 'Scheduled Account Deletion Cancelled',
      bodyHtml: `<p style="margin: 0 0 12px; font-size: 14px; line-height: 1.5; color: #3f3a34;">Hi ${safeName},</p><p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #3f3a34;">The scheduled deletion for your ASTERLYTH account has been cancelled. Your account, projects, and API keys will remain active.</p>`,
      footerNote: 'If you did not expect this change, please contact support@asterax.xyz.'
    });

    return sendEmail({
      to: recipient,
      subject: 'Your ASTERLYTH account deletion was cancelled',
      html,
      text: `Hi ${name || 'Developer'},\n\nThe scheduled deletion for your ASTERLYTH account has been cancelled. Your account and projects will remain active.\n\nSupport: support@asterax.xyz`,
      consoleNote: 'Account deletion cancelled'
    });
  }

  async function sendAccountSuspendedNotice({
    to,
    name,
    reason = '',
    policyUrl = '',
    policySection = ''
  }) {
    const recipient = String(to || '').trim();
    if (!recipient) return { delivered: false, mode: 'noop' };

    const safeName = escapeHtml(name || 'Developer');
    const html = renderBrandedCard({
      badgeText: 'Account Suspended',
      badgeBg: '#fef2f2',
      badgeColor: '#991b1b',
      badgeBorder: '#fecaca',
      title: 'Your ASTERLYTH Account Has Been Suspended',
      bodyHtml: `<p style="margin: 0 0 12px; font-size: 14px; line-height: 1.5; color: #3f3a34;">Hi ${safeName},</p><p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #3f3a34;">Your ASTERLYTH developer account has been suspended. Active dashboard sessions have been invalidated and API/site keys owned by this account are blocked.</p>`,
      reason: reason || 'Terms of Service enforcement action.',
      policyUrl: policyUrl || '/terms#prohibited-use',
      policySection: policySection || 'Terms of Service — Prohibited Use',
      footerNote: 'If you believe this suspension was made in error, please contact support@asterax.xyz to request a review.'
    });

    const text = [
      `Hi ${name || 'Developer'},`,
      '',
      'Your ASTERLYTH developer account has been suspended. Active sessions and API keys are blocked.',
      reason ? `Reason: ${reason}` : '',
      `Policy: ${resolvePolicyLink(policyUrl || '/terms#prohibited-use')}`,
      '',
      'Support: support@asterax.xyz'
    ].filter(Boolean).join('\n');

    return sendEmail({
      to: recipient,
      subject: 'Important: Your ASTERLYTH account has been suspended',
      html,
      text,
      consoleNote: 'Account suspended notice'
    });
  }

  return {
    sendEmailVerification,
    sendPasswordReset,
    sendAccountDeletionNotice,
    sendAccountDeletionCancelled,
    sendAccountSuspendedNotice
  };
}

module.exports = {
  createMailer
};
