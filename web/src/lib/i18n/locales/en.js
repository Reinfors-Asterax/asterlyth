export default {
    common: {
      loading: 'Loading Asterlyth...'
    },
    nav: {
      features: 'Features',
      howItWorks: 'How it works',
      sdk: 'SDK',
      faq: 'FAQ',
      docs: 'Docs',
      security: 'Security',
      dashboard: 'Dashboard',
      openDashboard: 'Open Dashboard',
      menu: 'Menu',
      backHome: 'Back to Home'
    },
    hero: {
      eyebrow: 'Form widget + REST API',
      title: 'Stop alt accounts and VPN abuse at signup.',
      subtitle:
        'Silent browser, device, and network scoring with lightweight proof-of-work—no image puzzles, no raw PII stored.',
      primaryCta: 'Open Dashboard',
      secondaryCta: 'Quick Start',
      telemetryTotal: 'Verifications',
      telemetryPassed: 'Passed',
      telemetryReview: 'Review',
      telemetryBlocked: 'Blocked',
      telemetryPrivacy: 'Pseudonymized',
      telemetryPrivacyValue: 'HMAC-SHA256',
      copy: 'Copy',
      copied: 'Copied',
      outcomes: 'Outcomes',
      demoLabel: 'Live widget preview',
      demoIdle: 'Verify you are human',
      demoChecking: 'Checking browser...',
      demoPassed: 'Verified',
      demoReview: 'Needs review (2FA)',
      demoBlocked: 'Blocked',
      demoReset: 'Reset',
      demoHint: 'Pick a scenario above, then click the box to see the verdict.',
      demoScenariosLabel: 'Demo scenario',
      demoScenarios: [
        { id: 'normal', label: 'Normal user', status: 'passed', riskScore: 0, signals: 'clean_session' },
        { id: 'repeat', label: '3rd account', status: 'review', riskScore: 55, signals: 'device_hash_seen (3x)' },
        { id: 'bot', label: 'Bot + VPN', status: 'blocked', riskScore: 90, signals: 'headless_browser, datacenter_ip' }
      ]
    },
    sdkTabs: {
      heading: 'Drop it into any form',
      subheading: 'Embed the widget, then verify tokens on your backend.',
      tablistLabel: 'SDK integration examples',
      tabs: [
        { id: 'html', label: '2-Line Form Guard' },
        { id: 'node', label: 'Node.js' },
        { id: 'curl', label: 'cURL (/siteverify)' }
      ]
    },
    privacyBento: {
      eyebrow: 'Privacy & Data Handling',
      heading: 'Built for UU PDP and GDPR',
      subheading: 'Block abusive signups without keeping personal data.',
      pipeline: {
        label: 'Storage pipeline',
        modeHmac: 'Masked + HMAC',
        modeZero: 'Zero-Retention',
        incomingLabel: 'Incoming signals',
        persistedLabel: 'Database write',
        hmacBadge: 'HMAC-SHA256',
        zeroBadge: 'In-memory only',
        hmacStatus: '1 row written · raw PII discarded',
        zeroStatus: '0 rows persisted · stateless verdict',
        omitted: 'omitted'
      },
      cards: [
        {
          tag: 'Zero-Retention',
          title: 'Stateless mode',
          description: 'Verify users without storing IPs or device logs.'
        },
        {
          tag: 'HMAC-Blinded',
          title: 'Keyed hashes and IP masking',
          description: 'Identifiers are hashed and IPs masked before storage.'
        },
        {
          tag: 'UU PDP & GDPR',
          title: 'Consent-first and self-hosted',
          description: 'Zero third-party trackers or cross-site cookies.'
        }
      ]
    },
    faq: {
      heading: 'Common questions',
      items: [
        {
          q: 'How does ASTERLYTH work without image puzzles?',
          a: 'Visitors pass in one click while silent checks filter bots.'
        },
        {
          q: "Can't a bot just click the checkbox automatically?",
          a: 'Hidden integrity checks fail bots before redeeming the token.'
        },
        {
          q: 'Does it depend on any external CAPTCHA service?',
          a: 'No. Everything runs self-hosted with zero third-party trackers.'
        },
        {
          q: 'Should I pair it with an edge CDN or WAF in production?',
          a: 'Yes. CDNs absorb DDoS; ASTERLYTH stops fake signups.'
        },
        {
          q: 'How is user data stored and deleted?',
          a: 'IPs are masked, IDs hashed, and records deleted in one click.'
        }
      ]
    },
    features: {
      heading: 'Four checks, tuned per website',
      subheading: 'Set custom risk rules for each site.',
      items: [
        {
          tag: 'browser',
          title: 'Browser Integrity',
          description: 'Stop headless browsers and spoofed environments at signup.'
        },
        {
          tag: 'rate-limit',
          title: 'Adaptive Challenge',
          description: 'Slow automated bulk signups without delaying real visitors.'
        },
        {
          tag: 'device',
          title: 'Alt Account Detection',
          description: 'Catch repeat signups even when cookies are cleared.'
        },
        {
          tag: 'network',
          title: 'VPN and Proxy Blocking',
          description: 'Block VPNs, proxies, Tor exits, and datacenter IPs.'
        }
      ]
    },
    steps: {
      heading: 'Integrate in three steps',
      subheading: 'Works with any form or hosted redirect.',
      items: [
        {
          step: '01',
          badge: 'ast_live_...',
          title: 'Create a project',
          description: 'Register your site to get isolated keys and rules.'
        },
        {
          step: '02',
          badge: 'asterlyth.js',
          title: 'Add the widget',
          description: 'Drop one script tag into your signup form.'
        },
        {
          step: '03',
          badge: 'POST /api/v1/siteverify',
          title: 'Verify on submit',
          description: 'Check the token on your backend before creating accounts.'
        }
      ],
      ctaTitle: 'Ready to block fake signups in two lines?',
      ctaSubtitle: 'Create a project in the dashboard, grab your site key, and verify tokens on your backend.'
    },
    footer: {
      dashboard: 'Dashboard',
      columns: {
        gettingStarted: 'Getting started',
        developers: 'Developers',
        legal: 'Legal',
        resources: 'Resources'
      },
      links: {
        createAccount: 'Create Account',
        signIn: 'Sign In',
        features: 'Features',
        howItWorks: 'How it works',
        sdkIntegration: 'SDK Integration',
        docs: 'Documentation',
        security: 'Security Architecture',
        restApi: 'REST API',
        hostedVerify: 'Hosted Verify',
        status: 'System Status',
        privacyPolicy: 'Privacy Policy',
        termsOfService: 'Terms of Service',
        dataProtection: 'Data Retention',
        quickStart: 'Quick Start',
        discord: 'Discord Community'
      },
      languageLabel: 'Language',
      copyright: 'Asterax Studio.'
    },
    legal: {
      lastUpdated: 'Last updated: December 6, 2026',
      tocLabel: 'On this page',
      documentsLabel: 'Legal documents',
      contactHeading: 'Privacy & Legal Contact',
      contactOperator: 'Operated by Asterax Studio',
      contactNote: 'For UU PDP, GDPR, CCPA, or PDPA data requests and security notices:',
      parentLegalLink: 'Asterax Studio Privacy Policy',
      privacy: {
        title: 'Privacy Policy',
        summaryTitle: 'At a glance',
        summaryItems: [
          { label: 'No ad tracking', detail: 'We never collect passwords, contacts, browsing history, or ad IDs.' },
          { label: 'Privacy-first defaults', detail: 'IP masking and 30-day retention are enabled out of the box.' },
          { label: 'One-click erasure', detail: 'Operators can purge any User ID from the dashboard or via API.' },
          { label: 'Vendor-neutral infra', detail: 'Only functional hosting, database, and email categories with encryption.' }
        ],
        intro:
          'ASTERLYTH, operated by Asterax Studio (asterax.xyz), helps website operators detect bots, VPN abuse, and duplicate accounts. This page explains what data ASTERLYTH processes, why it is processed, and how we support compliance with Indonesian and international data protection laws.',
        sections: [
          {
            id: 'data-collected',
            heading: '1. Data we process',
            body: 'We process only the minimum technical signals needed for bot mitigation and developer account security:',
            bullets: [
              {
                label: 'Verification signals',
                text: 'Project-scoped pseudonymous identifiers derived from device and browser signals, a signed random device identifier, and the connection IP.'
              },
              {
                label: 'Default log retention',
                text: 'Matching identifiers, risk outcomes, CPU core count, and a masked IP; detailed GPU, platform, screen, audio, and browser telemetry is stored only when the site operator enables detailed signal retention.'
              },
              {
                label: 'Developer accounts',
                text: 'Name, email address, email verification status, disposable-email domain check results, one-way SHA-256 verification and password-reset token hashes, and a salted scrypt password hash.'
              }
            ]
          },
          {
            id: 'data-not-collected',
            heading: '2. Data we do not collect',
            body: 'ASTERLYTH does not collect end-user passwords, local files, contacts, browsing history on other websites, or advertising IDs. We do not sell or share verification records for cross-context behavioral advertising.'
          },
          {
            id: 'purpose',
            heading: '3. How data is used',
            body: 'ASTERLYTH acts as a data processor on behalf of the website operator (the data controller) solely to flag automated bots, VPN or Tor connections, tampered browsers, and repeat signups from the same device.'
          },
          {
            id: 'data-protection',
            heading: '4. Retention, IP handling & consent controls',
            body: 'Operators control how long verification telemetry is kept and when external lookups run:',
            bullets: [
              {
                label: 'Configurable retention',
                text: 'Verification logs are retained for 30 days by default; site operators can choose a period from 1 to 365 days and run a manual purge.'
              },
              {
                label: 'Default IP masking',
                text: 'IP masking is enabled by default and applies before an IP is written to verification logs; the full IP is still used transiently for the requested check.'
              },
              {
                label: 'Optional external lookups',
                text: 'External IP intelligence lookups are disabled by default and can be enabled per site; when enabled, the connection IP may be checked against configured IP intelligence providers.'
              },
              {
                label: 'Explicit check gating',
                text: 'Both the hosted /verify page and embedded widget wait for the user to accept the device and network check before requesting a challenge or collecting browser signals.'
              }
            ]
          },
          {
            id: 'indonesia-compliance',
            heading: '5. Indonesian Law Compliance (UU PDP, PP No. 33/2026, UU ITE & PP PSTE)',
            body: 'For operators and end users in Indonesia, ASTERLYTH supports compliance with Indonesian personal data and electronic transaction regulations:',
            bullets: [
              {
                label: 'Applicable frameworks',
                text: 'Supports Law No. 27/2022 (UU PDP), Government Regulation No. 33/2026 (PP No. 33/2026), UU ITE (as amended), and PP PSTE (PP No. 71/2019).'
              },
              {
                label: 'Contractual necessity',
                text: 'Developer account data is processed strictly for dashboard access and security notices, unbundled from optional or marketing consent.'
              },
              {
                label: '72-hour breach notice',
                text: 'Written personal data breach notifications are provided to affected operators and authorities within 3 × 24 hours (72 hours) under Pasal 46 UU PDP.'
              },
              {
                label: 'Data subject rights',
                text: 'Operators can erase all verification logs and allowlist entries for a User ID in one click or via DELETE /api/v1/users/:userId.'
              }
            ]
          },
          {
            id: 'subprocessors-transfers',
            heading: '6. Subprocessors & Cross-Border Transfers',
            body: 'To operate ASTERLYTH reliably, we rely on third-party infrastructure subprocessors within strictly defined functional categories:',
            bullets: [
              {
                label: 'Infrastructure categories',
                text: 'Cloud hosting and edge infrastructure, managed cloud database providers, and transactional email delivery services.'
              },
              {
                label: 'Cross-border safeguards',
                text: 'International transfers are protected by TLS/at-rest encryption and contractual data protection safeguards.'
              }
            ]
          },
          {
            id: 'international-compliance',
            heading: '7. International Compliance (GDPR, UK GDPR, CCPA/CPRA & PDPA)',
            body: 'ASTERLYTH provides privacy-by-design controls to assist compliance with international data protection laws:',
            bullets: [
              {
                label: 'Built-in controls',
                text: 'Project-scoped pseudonymous IDs, configurable retention or Zero-Retention mode, IP masking, optional external lookups, and deletion tools.'
              },
              {
                label: 'Operator responsibility',
                text: 'Website operators remain responsible for their privacy notices, legal basis, and user requests under EU/UK GDPR, CCPA/CPRA, or Singapore PDPA.'
              }
            ]
          },
          {
            id: 'contact',
            heading: '8. Operator & Data Protection Contact',
            body: 'ASTERLYTH is operated by Asterax Studio (https://asterax.xyz). For data subject access, correction, erasure requests, or data protection inquiries under UU PDP, GDPR, CCPA, or PDPA, contact our privacy team at support@asterax.xyz.'
          }
        ]
      },
      terms: {
        title: 'Terms of Service',
        summaryTitle: 'At a glance',
        summaryItems: [
          { label: 'Verified accounts', detail: 'A verified, non-disposable email is required before issuing live API keys.' },
          { label: 'No quota abuse', detail: 'Signup flooding, automated account creation, and rate-limit abuse are prohibited.' },
          { label: 'Processor role', detail: 'ASTERLYTH follows your project retention and IP masking settings.' },
          { label: 'Indonesian law', detail: 'Governed by the laws of the Republic of Indonesia without limiting local rights.' }
        ],
        intro:
          'By using ASTERLYTH (operated by Asterax Studio, https://asterax.xyz), its APIs, SDKs, or Developer Dashboard, you agree to these terms.',
        sections: [
          {
            id: 'allowed-use',
            heading: '1. Allowed use',
            body: 'You may use ASTERLYTH solely for defensive security and fraud-prevention workflows:',
            bullets: [
              {
                label: 'Authorized properties',
                text: 'Use ASTERLYTH for bot mitigation, fraud prevention, and multi-account detection on websites and applications that you own or have written authorization to protect.'
              }
            ]
          },
          {
            id: 'credentials',
            heading: '2. Credentials and API keys',
            body: 'A verified, non-disposable developer email address is required before live API keys or projects can be issued. Keep your developer login, API keys, and webhook secrets confidential. If an API key is exposed, rotate it immediately from the dashboard.'
          },
          {
            id: 'prohibited-use',
            heading: '3. Prohibited use',
            body: 'The following activities are strictly prohibited on ASTERLYTH:',
            bullets: [
              {
                label: 'Unlawful tracking or surveillance',
                text: 'Do not use ASTERLYTH for advertising tracking, unlawful surveillance, or any activity that violates Indonesian law (including UU ITE and UU PDP) or applicable international privacy and computer-misuse laws.'
              },
              {
                label: 'Quota & rate-limit abuse',
                text: 'Signup flooding, automated account creation, and rate-limit or email quota abuse are strictly prohibited. Do not attempt to overload or disrupt the service.'
              }
            ]
          },
          {
            id: 'operator-responsibility',
            heading: '4. Operator compliance, consent & erasure API',
            body: 'Website operators (data controllers) and ASTERLYTH share clear responsibilities for lawful verification:',
            bullets: [
              {
                label: 'Processor role',
                text: 'ASTERLYTH acts strictly as a data processor following your project’s configured log retention and IP masking settings.'
              },
              {
                label: 'Notice & consent',
                text: 'Disclose security verification in your privacy notice and use data-mode="interactive" where prior consent is required.'
              },
              {
                label: 'User erasure',
                text: 'Fulfill erasure requests under UU PDP, GDPR, CCPA, or local law via the dashboard or DELETE /api/v1/users/:userId (asterlyth.deleteUser).'
              }
            ]
          },
          {
            id: 'no-warranty',
            heading: '5. No warranty & limitation of liability',
            body: 'ASTERLYTH is provided "as is". Risk scores and IP lookups are technical signals to assist your backend; you remain solely responsible for your final access, moderation, and account enforcement decisions.'
          },
          {
            id: 'governing-law',
            heading: '6. Governing law, suspension & contact',
            body: 'These terms are governed by the laws of the Republic of Indonesia without excluding mandatory consumer or data protection rights applicable in your jurisdiction. Asterax Studio may suspend accounts that abuse service limits or breach these terms. For legal or compliance inquiries, contact support@asterax.xyz.'
          }
        ]
      }
    },
    verify: {
      title: 'Device and Network Verification',
      subtitle: 'We check browser integrity, run a short Proof-of-Work challenge, and check for VPN or proxy traffic before granting access.',
      checksHeading: 'What gets checked',
      check1: 'SHA-256 Proof-of-Work and browser API integrity',
      check2: 'Hardware signals and VPN or proxy detection',
      consent: 'I agree to this device and network check for bot and repeat-account prevention.',
      btnReady: 'Verify Device',
      btnSubmitting: 'Verifying...',
      errInvalidSession: 'Verification session is invalid or expired.',
      errRejected: 'Verification was rejected.',
      errNetwork: 'Network error during verification.',
      riskScore: 'Risk Score',
      privacySummary: 'Privacy & Data',
      privacyProcessedLabel: 'What we process:',
      privacyProcessed: 'Project-scoped matching identifiers and risk results. Detailed device signals are not retained unless the site operator enables them; IPs are masked in logs by default.',
      privacyNeverLabel: 'Never collected:',
      privacyNever: 'Passwords, personal files, browsing history on other sites, contacts, or ad IDs.',
      privacyRetentionLabel: 'Retention and rights:',
      privacyRetention: 'Logs are kept according to the site owner policy and can be deleted upon request through the site administrator. External IP lookups are optional.'
    },
    overview: {
      charts: {
        dailyActivity: 'Daily activity',
        days: 'days',
        daysShort: 'd',
        verificationVolume: 'Verification Volume',
        verificationActivity: 'Verification Activity',
        checksPerDay: 'Checks per day',
        averageRiskScore: 'Average Risk Score',
        overallAvg: 'Overall avg',
        overallAvgRisk: 'Overall avg risk',
        flaggedAndBlocked: 'Flagged & Blocked',
        dailyThreatCount: 'Daily review + blocked count',
        riskTab: 'Risk',
        threatsTab: 'Threats',
        verifications: 'Verifications',
        passed: 'Passed',
        review: 'Review',
        blocked: 'Blocked',
        flaggedBlocked: 'Flagged / Blocked',
        avgRisk: 'Avg Risk Score',
        noData: 'No checks'
      }
    },
    admin: {
      abuseQueue: {
        tab: 'Abuse Queue',
        title: 'Platform Abuse Review Queue',
        subtitle: 'Auto-detected suspicious tenant behavior. Accounts are never auto-suspended; admin review is required.',
        statusOpen: 'Open',
        statusDismissed: 'Dismissed',
        statusThrottled: 'Throttled',
        statusSuspended: 'Suspended',
        statusAll: 'All',
        empty: 'No abuse flags matching this filter.',
        loading: 'Loading abuse flags…',
        developer: 'Developer',
        project: 'Project',
        flagType: 'Flag',
        severity: 'Severity',
        metrics: 'Evidence & Metrics',
        status: 'Status',
        actions: 'Actions',
        dismiss: 'Dismiss',
        throttle: 'Throttle',
        suspend: 'Suspend',
        resolvedSuccess: 'Abuse flag updated.',
        markFalsePositive: 'Mark False Positive & Whitelist',
        whitelistSuccess: 'Marked false positive and added to allowlist.'
      },
      allowlist: {
        tab: 'Allowlist / False Positives',
        title: 'Allowlist / False Positives',
        subtitle: 'Bypass disposable-email blocks and signup velocity throttles for verified emails, domains, or IPs.',
        typeLabel: 'Entry type',
        typeDomain: 'Domain',
        typeEmail: 'Email',
        typeIp: 'IP',
        placeholderEmail: 'founder@company.com',
        placeholderIp: '203.0.113.10',
        placeholderDomain: 'company.com',
        ttlPlaceholder: 'TTL (hours, optional)',
        reasonPlaceholder: 'Reason note (optional)',
        addBtn: 'Add Override',
        loading: 'Loading allowlist…',
        empty: 'No active allowlist overrides.',
        colType: 'Type',
        colValue: 'Value',
        colReason: 'Reason',
        colExpires: 'Expires',
        colActions: 'Actions',
        never: 'Never',
        removeBtn: 'Remove',
        addedSuccess: 'Allowlist override added.',
        removedSuccess: 'Allowlist override removed.'
      },
      gate: {
        title: 'Operations Console',
        subtitle: 'Restricted Administrator Access',
        body: 'Sign in to your dashboard as usual. Open the operations console only when you choose it from the dashboard.',
        backBtn: 'Return to dashboard',
        lightTheme: 'Switch to light theme',
        darkTheme: 'Switch to dark theme'
      },
      portal: {
        title: 'Operations Console',
        subtitle: 'Developer Accounts & Abuse Moderation',
        refresh: 'Refresh',
        dashboard: 'Dashboard',
        signOut: 'Sign out',
        tabAccounts: 'Accounts',
        tabAbuse: 'Abuse Queue',
        tabAllowlist: 'Allowlist',
        tabAudit: 'Audit Log',
        statDevelopers: 'Developers',
        statActive: 'Active',
        statSuspended: 'Suspended',
        statDeleting: 'Deleting',
        statProjects: 'Projects',
        statChecks: 'Verifications'
      },
      accounts: {
        searchPlaceholder: 'Search name, email, or account ID...',
        loading: 'Loading accounts...',
        empty: 'No developer accounts match your filter.',
        statusAll: 'all',
        statusActive: 'active',
        statusSuspended: 'suspended',
        statusDeleting: 'deleting',
        badgeSuspended: 'Suspended',
        badgeActive: 'Active',
        badgeAdminDelete: 'Admin Delete',
        badgeDeleting: 'Deleting',
        reasonPrefix: 'Reason:',
        projUnit: 'proj',
        checksUnit: 'checks'
      },
      inspector: {
        emptyPrompt: 'Select a developer account to inspect projects or manage suspension.',
        loading: 'Loading account details...',
        joined: 'Joined',
        suspended: 'Suspended',
        active: 'Active',
        accountSuspended: 'Account Suspended',
        since: 'Since',
        reasonPrefix: 'Reason:',
        restoreNoteLabel: 'Restore Note (optional, logged in audit trail)',
        restoreNotePlaceholder: 'e.g., Compliance review cleared',
        restoring: 'Restoring...',
        restoreBtn: 'Restore Account Access',
        suspendReasonLabel: 'Suspension Reason (synced with Terms / Privacy & logged)',
        suspendNotePlaceholder: 'Optional specific evidence / reference note...',
        suspending: 'Suspending...',
        suspendBtn: 'Suspend Account & Revoke Keys',
        deletionTitle: 'Account Deletion',
        adminScheduledPrefix: 'Scheduled for permanent deletion by admin on',
        userScheduledPrefix: 'User scheduled deletion for',
        cancelDeletion: 'Cancel Scheduled Deletion',
        deleteReasonLabel: 'Deletion Reason (synced with Terms / Privacy & logged)',
        deleteNotePlaceholder: 'Optional enforcement reference note...',
        silentDeleteLabel: 'Silent ban / purge (do not email user)',
        scheduleDeleteBtn: 'Schedule Deletion (7-Day Grace)',
        instantDeleteToggle: 'Instant Permanent Delete (No Grace Period)',
        instantDeleteWarning: 'Immediately deletes all projects, API keys, and verification logs.',
        instantConfirmLabel: 'Type user email to confirm:',
        instantConfirmBtn: 'Permanently Delete Now',
        cancel: 'Cancel',
        projectsHeading: 'Projects',
        noProjects: 'No projects created.',
        checksLabel: 'checks',
        pauseKey: 'Pause',
        resumeKey: 'Resume'
      },
      audit: {
        loading: 'Loading audit trail...',
        empty: 'No administrative actions recorded yet.',
        colTime: 'Time',
        colAction: 'Action',
        colTarget: 'Target',
        colReason: 'Reason'
      }
    },
    emailVerification: {
      bannerTitle: 'Verify your email address',
      bannerBody: 'Confirm your email address to unlock project and API key creation.',
      resendButton: 'Resend verification email',
      resendingButton: 'Sending...',
      resendSuccess: 'Verification email sent. Please check your inbox.',
      verifySuccess: 'Email verified! You can now create projects and API keys.',
      verifyInvalid: 'Verification link is invalid or has expired.',
      gateNotice: 'Verify your email address first to create a project or API key.',
      widgetTitle: 'Asterlyth Security Check',
      widgetPrompt: 'Click to verify you are human',
      widgetChecking: 'Verifying device...',
      widgetVerified: 'Verified',
      widgetBlocked: 'Verification blocked or failed. Please try again.',
      widgetRequired: 'Please complete security verification first.'
    },
    sdkBlindIds: {
      toggleLabel: 'Zero-PII Pre-Blinded IDs (Client-side SHA-256)',
      toggleDesc: 'Hash userId in the browser with SHA-256(siteKey + ":" + userId) before it leaves the client. Raw user IDs never touch Asterlyth servers.',
      badge: 'blinded: true'
    },
    teamAndScopes: {
      scopesTitle: 'Primary Key Scopes',
      scopesDesc: 'Control what your primary project API key can access. Full Access (*) enables all endpoints; selecting any specific scope switches to least-privilege mode.',
      scopesHint: 'Changes apply to the project API key immediately after clicking Save Scopes.',
      scopeFull: 'Full Access (*)',
      scopeFullDesc: 'Unrestricted access to all API v1 endpoints (overrides individual scopes).',
      scopeLiveVerify: 'live_verify',
      scopeLiveVerifyDesc: 'Create sessions, redeem tokens (/siteverify), and check IPs.',
      scopeAnalytics: 'read_only_analytics',
      scopeAnalyticsDesc: 'Read verification logs via GET /api/v1/verifications.',
      scopeErasure: 'erasure_only',
      scopeErasureDesc: 'Erase user records via DELETE /api/v1/users/:userId.',
      saveScopes: 'Save Scopes',
      saving: 'Saving...',
      scopesSaved: 'API key scopes updated',
      scopesError: 'Failed to update scopes',
      teamTitle: 'Project Team Members',
      teamDesc: 'Grant other registered developers viewer, developer, or owner access to this project.',
      emailPlaceholder: 'teammate@company.com',
      roleLabel: 'Member role',
      roleViewer: 'Viewer',
      roleDeveloper: 'Developer',
      roleOwner: 'Owner',
      addMember: 'Add',
      loading: 'Loading team...',
      memberAdded: 'Team member added',
      roleUpdated: 'Member role updated',
      memberRemoved: 'Team member removed',
      memberError: 'Failed to update team'
    },
    policyMode: {
      title: 'Policy Mode',
      description: 'Choose whether rules actively block/challenge traffic or run in dry-run shadow mode.',
      enforce: 'Enforce',
      observe: 'Observe (Dry-Run)',
      observeHint: 'All requests are allowed through. Real block or challenge decisions are logged as shadow events.'
    },
    replay24h: {
      title: 'Historical 24h Traffic Replay',
      subtitle: 'Re-evaluate your candidate score thresholds against the last 24 hours of stored traffic.',
      button: 'Replay Last 24h Traffic',
      running: 'Replaying…',
      totalEvaluated: 'Total Evaluated',
      newlyBlocked: 'Newly Blocked',
      newlyChallenged: 'Newly Challenged',
      newlyAllowed: 'Newly Allowed',
      empty: 'No verification traffic recorded in the last 24 hours.',
      error: 'Failed to replay 24h traffic.'
    },
    dashboard: {
      powFailed: 'Could not complete security check. Please try again.',
      allowlisted: (type, value) => `Allowlisted ${type}: ${value}`,
      removedAllowlist: 'Removed from allowlist',
      eraseTitle: 'Erase User Data (GDPR)',
      eraseMessage: (userId) => `Permanently erase all verification records for "${userId}"? This action cannot be undone.`,
      eraseConfirm: 'Erase Records',
      erasedToast: (count, userId) => `Erased ${count} record(s) for ${userId}`,
      purgedToast: (count) => `Purged ${count} expired record(s)`,
      forgotSentFallback: 'If an account exists for that email, a reset link has been sent.',
      passwordUpdated: 'Password updated',
      invalidCredentials: 'Invalid email or password',
      resendFailed: 'Unable to resend verification email.',
      adminPrompt: 'Enter administrator secret:',
      adminOpenFailed: 'Unable to open operations console.',
      profileUpdated: 'Profile updated',
      deletionScheduled: 'Account scheduled for deletion in 7 days. You can cancel anytime from Account Settings.',
      deletionCancelled: 'Scheduled account deletion has been cancelled.',
      secretsCreateTitle: 'Save Your Secrets Now',
      secretsCreateSubtitle: 'These secrets are only shown once. Store them securely before closing this dialog.',
      projectCreated: 'Website project created',
      projectUpdated: 'Project updated',
      deleteProjectTitle: 'Delete Website Project',
      deleteProjectMessage: (name) => `Permanently delete "${name}", its API keys, allowlist, and all verification logs? This cannot be undone.`,
      deleteProjectConfirm: 'Delete Project',
      deletedProject: (name) => `Deleted ${name}`,
      policySaved: 'Protection rules saved',
      webhookSaved: 'Webhook URL saved',
      webhookDelivered: (status) => `Webhook delivered (HTTP ${status})`,
      webhookFailed: 'Webhook test failed',
      rotateKeyTitle: 'Rotate API Key',
      rotateKeyMessage: 'Existing backend integrations will immediately need the new API key. Continue?',
      rotateKeyConfirm: 'Rotate Key',
      newApiKeyTitle: 'Save Your New API Key',
      newApiKeySubtitle: 'Your previous API key has been invalidated. This new key is only shown once.',
      apiKeyRotated: 'API Key rotated',
      rotateWebhookTitle: 'Rotate Webhook Secret',
      rotateWebhookMessage: 'Existing webhook signature verification will immediately need the new secret. Continue?',
      rotateWebhookConfirm: 'Rotate Secret',
      newWebhookTitle: 'Save Your New Webhook Secret',
      newWebhookSubtitle: 'Your previous webhook secret has been invalidated. This new secret is only shown once.',
      webhookRotated: 'Webhook secret rotated',
      exportFailed: 'Unable to export audit logs',
      logsExported: 'Audit logs exported'
    },
    sdkTab: {
      colEvent: 'Event',
      colStatus: 'Status',
      colLatency: 'Latency',
      colAction: 'Action',
      failed: 'Failed',
      retrying: 'Retrying...',
      retry: 'Retry',
      redelivered: 'Webhook redelivered',
      retryFailed: (reason) => `Retry failed: ${reason}`,
      retryFailedGeneric: 'Retry failed',
      hostedCopied: 'Hosted snippet copied',
      copy: 'Copy',
      scopedKeyCreated: 'Scoped API key created',
      scopedKeyCreateError: 'Failed to create key',
      scopedKeyRevoked: 'API key revoked',
      scopedKeyRevokeError: 'Failed to revoke key',
      apiKeyCopied: 'API key copied',
      fullAccess: 'Full Access (*)',
      revoked: 'Revoked',
      subTabIntegration: 'Integration & Keys',
      subTabAccess: 'Access & Team',
      scopedKeysDesc: 'Issue separate revocable keys with least-privilege scopes for specific services instead of sharing your primary project secret key.',
      credentialsTitle: 'API Credentials',
      credentialsDesc: 'Site Key for frontend, API Key for backend',
      copyEnv: 'Copy .env',
      envCopied: '.env variables copied',
      siteKeyLabel: 'Site Key (Public)',
      copySiteKey: 'Copy Site Key',
      siteKeyCopied: 'Site Key copied',
      apiKeyLabel: 'API Key (Secret)',
      hiddenForSecurity: 'Hidden for security. Rotate to generate a new secret.',
      hideApiKey: 'Hide API Key',
      revealApiKey: 'Reveal API Key',
      copyApiKey: 'Copy API Key',
      rotate: 'Rotate',
      webhooksOptional: 'Webhooks (Optional)',
      webhookSecretLabel: 'Webhook Secret (HMAC-SHA256)',
      hideWebhookSecret: 'Hide Webhook Secret',
      revealWebhookSecret: 'Reveal Webhook Secret',
      copyWebhookSecret: 'Copy Webhook Secret',
      webhookSecretCopied: 'Webhook secret copied',
      webhookUrlLabel: 'Webhook URL',
      save: 'Save',
      sendingTest: 'Sending...',
      sendTestEvent: 'Send Test Event',
      aiPromptLabel: 'Target framework for AI prompt',
      step1Title: '1. Drop-In Form Widget (Fastest)',
      step1Copied: 'Form widget snippet copied',
      step2Title: '2. Programmatic JS SDK (SPA / React)',
      step2Copied: 'Programmatic SDK snippet copied',
      step3Title: '3. Shadow DOM Widget (Optional)',
      step3Copied: 'Widget snippet copied',
      step4Title: '4. Backend (Verify on Form Submit)',
      step4Copied: 'Backend snippet copied',
      step5Title: '5. Webhook Signature Verification (HMAC-SHA256)',
      step5Copied: 'Webhook verification snippet copied',
      restEndpointsTitle: 'REST API Endpoints',
      curlCopied: 'cURL snippet copied',
      hostedTitle: 'Hosted Redirect (/verify)'
    },
    zeroSdk: {
      badge: 'Awaiting First Event',
      title: 'Connect your app to start verifying',
      subtitle: 'No SDK or /api/v1/siteverify traffic has arrived for this project yet. This card hides automatically once your first event is recorded.',
      refreshBtn: 'Refresh status',
      refreshingBtn: 'Checking...',
      stillWaitingToast: 'No verification events received yet.',
      originsLabel: 'Allowed Origins',
      originsEmpty: 'Not restricted (allows all origins). Add your domain before production.',
      originsLocalhost: 'Localhost only. Add your production domain before going live.',
      originsReady: (count) => `${count} domain(s) configured.`,
      originsAction: 'Configure',
      snippetLabel: 'SDK & Credentials',
      snippetDesc: 'Copy your public Site Key or drop-in widget snippet.',
      copySiteKey: 'Copy Site Key',
      copyEnv: 'Copy .env',
      copied: 'Copied',
      dismissLabel: 'Dismiss',
      openSdk: 'SDK & Keys',
      firstEventLabel: 'First Verification',
      firstEventDesc: 'Run a live test in /verify or submit a form with POST /api/v1/siteverify.',
      testVerifyBtn: 'Test Verify UI'
    },
    auditSignals: {
      roleLabel: 'Role',
      codeLabel: 'Code',
      caveatLabel: 'Benign / shared-environment note',
      detailLabel: 'Backend detail',
      fallbackWhat: (label, code) =>
        `Triggered "${label || code || 'risk signal'}" during verification evaluation.`,
      fallbackCaveat: 'Evaluate alongside other signals; single indicators can occur in normal setups.',
      byCode: {
        device_collision: {
          what: 'Hardware, rendering, or device fingerprint attributes matched an earlier verified account on this project.',
          caveat: 'Consumer devices with identical GPU/CPU/OS configurations (e.g. popular laptops, phones, or VMs) can collide without being the same person.'
        },
        vpn_blocked: {
          what: 'The client IP matched an active VPN, proxy, Tor exit node, or hosting/datacenter ASN.',
          caveat: 'Legitimate users on corporate VPNs, privacy relays, or university/cloud-routed networks may also trigger this.'
        },
        soft_proxy: {
          what: 'A low-risk proxy or consumer privacy relay (such as Cloudflare WARP) was detected.',
          caveat: 'Commonly used by privacy-conscious users or mobile carriers; scored softly rather than hard-blocked.'
        },
        historical_ip: {
          what: 'The request came from an IP subnet previously seen on another account in this project.',
          caveat: 'Shared home Wi-Fi, ISP CGNAT, campus networks, and office NAT gateways routinely share subnets across unrelated users.'
        },
        recent_ip: {
          what: 'The request came from an IP subnet recently used by another verification on this project.',
          caveat: 'Multiple signups from the same household, dorm, office, or carrier CGNAT tower can trigger this.'
        },
        subnet_velocity_carrier: {
          what: 'An elevated burst of signups/verifications was observed from the same mobile carrier or ISP subnet.',
          caveat: 'Large CGNAT pools can concentrate many genuine users behind a small set of IPv4 subnets during peak hours.'
        },
        subnet_asn_velocity: {
          what: 'Verification velocity across this subnet and ASN exceeded normal thresholds.',
          caveat: 'Shared campus, event, or office networks can briefly spike velocity.'
        },
        geo_velocity: {
          what: 'The account or device appeared in a distant geographic region faster than normal travel allows.',
          caveat: 'Switching a VPN on/off or mobile carrier roaming can cause sudden IP geolocation jumps.'
        },
        sec_fetch_dest_missing: {
          what: 'Modern Chromium User-Agent was observed without expected Sec-Fetch-* request metadata.',
          caveat: 'Older proxies, stripped corporate firewalls, or privacy extensions can remove Sec-Fetch headers.'
        },
        sec_fetch_dest_unusual: {
          what: 'The Sec-Fetch-Dest header value did not match a standard browser navigation or fetch flow.',
          caveat: 'Embedded WebViews or custom in-app browsers may emit non-standard fetch metadata.'
        },
        edge_ja4_verified: {
          what: 'Edge TLS/JA4 fingerprint metadata was present and verified.',
          caveat: 'Informational context (+0 pts); confirms edge telemetry was available.'
        },
        edge_legacy_tls: {
          what: 'The client connected using an older TLS version observed at the edge.',
          caveat: 'Legacy OS builds or corporate TLS-inspecting proxies can downgrade TLS versions.'
        },
        edge_http1_anomaly: {
          what: 'The edge observed HTTP/1.1 instead of HTTP/2+ from a modern browser signature.',
          caveat: 'Some antivirus/corporate HTTPS proxies or older load balancers downgrade connections to HTTP/1.1.'
        },
        edge_proto_mismatch: {
          what: 'The TLS/HTTP protocol profile at the edge conflicted with the claimed browser User-Agent.',
          caveat: 'SSL-intercepting corporate proxies or security appliances can alter TLS fingerprints.'
        },
        edge_ja4h_missing_fetch_metadata: {
          what: 'Edge JA4H inspection observed missing Sec-Fetch-* metadata on the HTTP request.',
          caveat: 'Privacy proxies or embedded WebViews may omit Sec-Fetch headers.'
        },
        edge_ja4h_anomaly: {
          what: 'The edge HTTP header fingerprint (JA4H) deviated from expected browser patterns.',
          caveat: 'Browser extensions or custom HTTP proxies can modify header ordering.'
        },
        edge_datacenter_as_org: {
          what: 'Edge ASN metadata identified the connection as originating from a datacenter or hosting provider.',
          caveat: 'Corporate VPNs, cloud VDI desktops, and some privacy relays route through hosting ASNs.'
        },
        engine_spoof_mismatch: {
          what: 'Client Hints, GPU renderer, or rendering engine traits conflicted with the claimed User-Agent or OS.',
          caveat: 'Privacy browsers or anti-fingerprinting extensions that spoof UA/GPU strings can trigger this.'
        },
        declared_ai_agent: {
          what: 'The browser or User-Agent explicitly declared an automated/AI browser agent.',
          caveat: 'May be intentional when users run accessibility tools or authorized AI assistants.'
        },
        canvas_randomized: {
          what: 'Canvas output varied within the same session, indicating active fingerprint randomization.',
          caveat: 'Informational (+0 pts); common in Brave, Firefox resistFingerprinting, or privacy extensions.'
        },
        audio_randomized: {
          what: 'AudioContext output varied within the same session, indicating fingerprint randomization.',
          caveat: 'Informational (+0 pts); common in privacy-hardened browsers.'
        },
        timezone_offset_mismatch: {
          what: 'Reported Intl timezone name did not match the browser UTC offset.',
          caveat: 'Privacy tools or travelers with manually overridden system clocks/timezones can trigger this.'
        },
        timezone_ip_mismatch: {
          what: 'Browser timezone differed significantly from the IP geolocation timezone.',
          caveat: 'VPN users, travelers, or privacy browsers locked to UTC commonly show a timezone mismatch.'
        },
        pow_solve_too_fast: {
          what: 'The Proof-of-Work challenge completed faster than expected for normal browser execution.',
          caveat: 'High-end desktop CPUs can occasionally solve low-difficulty challenges very quickly.'
        },
        pow_core_throttling: {
          what: 'Proof-of-Work solve duration did not align with the claimed CPU core count.',
          caveat: 'Battery saver mode, background tab throttling, or VM CPU limits can skew solve times.'
        },
        render_tuple_replay_burst: {
          what: 'Identical (canvas_hash, render_hash) pairs were replayed across multiple distinct /24 subnets.',
          caveat: 'Identical managed enterprise images or VDI fleets on rotating IPs can occasionally share render tuples.'
        },
        browser_integrity_anomaly: {
          what: 'A browser environment integrity anomaly or decoy check was triggered.',
          caveat: 'Aggressive script blockers or DOM-modifying extensions can sometimes interfere with integrity probes.'
        },
        browser_tamper: {
          what: 'Runtime tampering or hooked browser APIs were detected during signal collection.',
          caveat: 'Privacy/anti-fingerprint extensions that wrap navigator/canvas APIs may resemble tampering.'
        },
        synthetic_interaction: {
          what: 'Input or interaction timing patterns matched automated or headless execution.',
          caveat: 'Password managers, autofill tools, or assistive keyboard navigation can produce fast/uniform events.'
        },
        screen_touch_mismatch: {
          what: 'Screen dimensions conflicted with claimed mobile/desktop and touch-point flags.',
          caveat: '2-in-1 laptops, external monitors attached to tablets, or browser zoom can affect reported dimensions.'
        },
        mobile_blocked: {
          what: 'A mobile or tablet device was rejected because Desktop-Only mode is enabled.',
          caveat: 'Tablets in desktop mode or narrow viewports may be classified as mobile.'
        },
        login_form_bypass: {
          what: 'Login form detected; single-device alt-ring penalty was bypassed.',
          caveat: 'Informational (+0 pts); prevents locking out legitimate users signing in from a shared device.'
        },
        unconfigured_login_form: {
          what: 'Form looked like a login form without explicit action="login"; alt-ring checks remained active.',
          caveat: 'Informational (+0 pts); set action: "login" in the SDK if this is a login flow.'
        },
        whitelisted: {
          what: 'Request matched a project allowlist entry and bypassed risk penalties.',
          caveat: 'Informational (+0 pts); managed in the project Allowlist tab.'
        }
      }
    }
};
