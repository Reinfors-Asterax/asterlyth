function createMailer({ resendApiKey = '', emailFrom = '' } = {}) {
  const apiKey = String(resendApiKey || '').trim();
  const from = String(emailFrom || 'ASTERLYTH Security <onboarding@resend.dev>').trim();

  async function sendEmail({ to, subject, html, text, consoleNote }) {
    const recipient = String(to || '').trim();
    if (!recipient) return { delivered: false, mode: 'noop' };

    if (!apiKey) {
      console.log(`[ASTERLYTH Mailer] RESEND_API_KEY not set. ${consoleNote || subject} -> ${recipient}`);
      return { delivered: false, mode: 'console' };
    }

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
      })
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.error(`[ASTERLYTH Mailer] Resend API error (${res.status}):`, errText);
      return { delivered: false, mode: 'resend_error' };
    }

    return { delivered: true, mode: 'resend' };
  }

  function escapeHtml(val) {
    return String(val || '').replace(/[<>&"]/g, ch => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[ch]));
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
          <a href="${resetUrl}" style="display: inline-block; padding: 10px 18px; background: #171717; color: #ffffff; text-decoration: none; border-radius: 8px; font-size: 14px; font-weight: 600;">
            Reset Password
          </a>
        </p>
        <p style="margin: 0 0 8px; font-size: 12px; color: #737373;">
          This link expires in 20 minutes and can only be used once. If you didn&apos;t request this, you can safely ignore this email.
        </p>
        <p style="margin: 0; font-size: 11px; color: #a3a3a3; word-break: break-all;">${resetUrl}</p>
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

  async function sendAccountDeletionNotice({ to, name, scheduledAt, initiatedBy = 'user', reason = '', dashboardUrl = '' }) {
    const recipient = String(to || '').trim();
    if (!recipient || !scheduledAt) return { delivered: false, mode: 'noop' };

    const isAdmin = initiatedBy === 'admin';
    const safeName = escapeHtml(name || 'Developer');
    const safeReason = escapeHtml(reason || '');
    const formattedDate = new Date(scheduledAt).toUTCString();
    const subject = isAdmin
      ? 'Important: Your ASTERLYTH account is scheduled for permanent deletion'
      : 'Your ASTERLYTH account deletion is scheduled (7-day grace period)';

    const intro = isAdmin
      ? `An administrator has scheduled your ASTERLYTH account for permanent deletion on <strong>${escapeHtml(formattedDate)}</strong> (in 7 days). This deletion cannot be cancelled from your profile.`
      : `You requested permanent deletion of your ASTERLYTH account. Your account and all associated projects, API keys, and verification logs will be permanently deleted on <strong>${escapeHtml(formattedDate)}</strong> (in 7 days).`;

    const reasonHtml = safeReason
      ? `<p style="margin: 0 0 16px; padding: 12px; background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; font-size: 13px; color: #991b1b;"><strong>Reason:</strong> ${safeReason}</p>`
      : '';

    const actionHtml = !isAdmin && dashboardUrl
      ? `<p style="margin: 0 0 20px;"><a href="${escapeHtml(dashboardUrl)}" style="display: inline-block; padding: 10px 18px; background: #171717; color: #ffffff; text-decoration: none; border-radius: 8px; font-size: 14px; font-weight: 600;">Manage or Cancel in Dashboard</a></p>`
      : '';

    const footerNote = isAdmin
      ? 'If you believe this was made in error, please contact support before the scheduled deletion date.'
      : 'Changed your mind? Sign in to your ASTERLYTH dashboard and cancel the deletion from Account Settings before the scheduled date.';

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #171717;">
        <h2 style="margin: 0 0 12px; font-size: 18px; color: #991b1b;">Account Deletion Scheduled</h2>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #404040;">Hi ${safeName},</p>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #404040;">${intro}</p>
        ${reasonHtml}
        ${actionHtml}
        <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #737373;">${footerNote}</p>
      </div>
    `;

    const text = [
      `Hi ${name || 'Developer'},`,
      '',
      isAdmin
        ? `An administrator has scheduled your ASTERLYTH account for permanent deletion on ${formattedDate} (in 7 days). This action cannot be cancelled from your profile.`
        : `You requested permanent deletion of your ASTERLYTH account. It will be permanently deleted on ${formattedDate} (in 7 days).`,
      reason ? `Reason: ${reason}` : '',
      !isAdmin && dashboardUrl ? `Cancel anytime before then: ${dashboardUrl}` : '',
      '',
      footerNote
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
    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #171717;">
        <h2 style="margin: 0 0 12px; font-size: 18px;">Scheduled Account Deletion Cancelled</h2>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #525252;">
          Hi ${safeName}, the scheduled deletion for your ASTERLYTH account has been cancelled. Your account and projects will remain active.
        </p>
      </div>
    `;

    return sendEmail({
      to: recipient,
      subject: 'Your ASTERLYTH account deletion was cancelled',
      html,
      text: `Hi ${name || 'Developer'},\n\nThe scheduled deletion for your ASTERLYTH account has been cancelled. Your account and projects will remain active.`,
      consoleNote: 'Account deletion cancelled'
    });
  }

  return {
    sendPasswordReset,
    sendAccountDeletionNotice,
    sendAccountDeletionCancelled
  };
}

module.exports = {
  createMailer
};
