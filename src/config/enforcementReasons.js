const TOS_ENFORCEMENT_REASONS = [
  {
    key: 'acceptable_use_abuse',
    label: 'Acceptable Use / API Abuse',
    policyPath: '/terms#prohibited-use',
    policySection: 'Terms of Service — Prohibited Use',
    defaultDetail: 'Automated abuse, rate-limit evasion, or prohibited API usage.'
  },
  {
    key: 'multi_account_evasion',
    label: 'Multi-Account Evasion',
    policyPath: '/terms#allowed-use',
    policySection: 'Terms of Service — Allowed Use',
    defaultDetail: 'Creating or operating multiple accounts to bypass limits or enforcement.'
  },
  {
    key: 'credential_compromise',
    label: 'Credential Compromise / Unauthorized Sharing',
    policyPath: '/terms#credentials',
    policySection: 'Terms of Service — Credentials & Security',
    defaultDetail: 'Compromised API keys or unauthorized credential sharing.'
  },
  {
    key: 'severe_policy_breach',
    label: 'Severe Policy Breach',
    policyPath: '/terms#operator-responsibility',
    policySection: 'Terms of Service — Operator Responsibility',
    defaultDetail: 'Severe violation of Asterlyth Terms of Service or operator obligations.'
  },
  {
    key: 'user_erasure_request',
    label: 'User Data Erasure Request',
    policyPath: '/privacy#indonesia-compliance',
    policySection: 'Privacy Policy — Data Rights & Erasure',
    defaultDetail: 'Account and data erasure processed per user privacy request.'
  },
  {
    key: 'custom',
    label: 'Other / Custom',
    policyPath: '/terms#prohibited-use',
    policySection: 'Terms of Service — Prohibited Use',
    defaultDetail: ''
  }
];

const REASON_MAP = new Map(TOS_ENFORCEMENT_REASONS.map(item => [item.key, item]));

function resolveEnforcementReason(body = {}) {
  const reasonCode = String(body?.reasonCode || '').trim();
  const preset = REASON_MAP.get(reasonCode) || null;
  const rawReason = String(body?.reason || '').trim().slice(0, 500);
  const reason = rawReason || (preset ? (preset.defaultDetail ? `${preset.label}: ${preset.defaultDetail}` : preset.label) : '');
  const policyUrl = String(body?.policyUrl || preset?.policyPath || '/terms#prohibited-use').trim().slice(0, 300);
  const policySection = String(body?.policySection || preset?.policySection || 'Terms of Service').trim().slice(0, 200);

  return {
    reasonCode: preset ? preset.key : (reasonCode || 'custom'),
    reason,
    policyUrl,
    policySection
  };
}

module.exports = {
  TOS_ENFORCEMENT_REASONS,
  resolveEnforcementReason
};
