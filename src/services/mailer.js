function createMailer({ resendApiKey = '', emailFrom = '' } = {}) {
  const apiKey = String(resendApiKey || '').trim();
  const from = String(emailFrom || 'ASTGAT Security <onboarding@resend.dev>').trim();

  async function sendPasswordReset({ to, name, resetUrl }) {
    const recipient = String(to || '').trim();
    if (!recipient || !resetUrl) return { delivered: false, mode: 'noop' };

    if (!apiKey) {
      console.log(`[ASTGAT Mailer] RESEND_API_KEY not set. Password reset link for ${recipient}: ${resetUrl}`);
      return { delivered: false, mode: 'console' };
    }

    const safeName = String(name || 'Developer').replace(/[<>&"]/g, '');
    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #171717;">
        <h2 style="margin: 0 0 12px; font-size: 18px;">Reset your ASTGAT password</h2>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #525252;">
          Hi ${safeName}, we received a request to reset the password for your ASTGAT Security Cloud account.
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

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from,
        to: [recipient],
        subject: 'Reset your ASTGAT Security Cloud password',
        html,
        text: `Hi ${safeName},\n\nReset your ASTGAT Security Cloud password (expires in 20 minutes):\n${resetUrl}\n\nIf you didn't request this, you can ignore this email.`
      })
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.error(`[ASTGAT Mailer] Resend API error (${res.status}):`, errText);
      return { delivered: false, mode: 'resend_error' };
    }

    return { delivered: true, mode: 'resend' };
  }

  return { sendPasswordReset };
}

module.exports = {
  createMailer
};
