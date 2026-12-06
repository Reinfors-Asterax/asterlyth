export const TOS_ENFORCEMENT_REASONS = [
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

export function getEnforcementReasonPayload(reasonCode, customDetail = '') {
  const preset = TOS_ENFORCEMENT_REASONS.find(item => item.key === reasonCode) || TOS_ENFORCEMENT_REASONS[TOS_ENFORCEMENT_REASONS.length - 1];
  const detail = String(customDetail || '').trim();
  const reason = detail
    ? (preset.key === 'custom' ? detail : `${preset.label}: ${detail}`)
    : (preset.defaultDetail ? `${preset.label}: ${preset.defaultDetail}` : preset.label);

  return {
    reasonCode: preset.key,
    reason,
    policyUrl: preset.policyPath,
    policySection: preset.policySection
  };
}
