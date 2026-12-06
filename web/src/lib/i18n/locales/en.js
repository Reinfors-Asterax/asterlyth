export default {
    common: {
      loading: 'Loading Asterlyth...'
    },
    nav: {
      features: 'Features',
      howItWorks: 'How it works',
      sdk: 'SDK',
      faq: 'FAQ',
      dashboard: 'Dashboard',
      openDashboard: 'Open Dashboard',
      menu: 'Menu',
      backHome: 'Back to Home'
    },
    hero: {
      eyebrow: 'Form widget + REST API',
      title: 'Stop alt accounts and VPN abuse at signup.',
      subtitle:
        'Catch headless browsers, repeat devices, and VPN signups with one small widget and REST API.',
      primaryCta: 'Open Dashboard',
      secondaryCta: 'Quick Start',
      statusPill: 'Gateway Online · Stateless & HMAC-Blinded',
      telemetryVerified: 'Verified',
      telemetryBlocked: 'Blocked',
      telemetryPrivacy: 'Zero-PII',
      telemetryPrivacyValue: 'HMAC-SHA256',
      inspectorWidgetLabel: 'Embedded Widget',
      inspectorResponseLabel: 'POST /api/v1/siteverify',
      inspectorCopyPayload: 'Copy JSON',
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
      subheading: 'Add the script and data-asterlyth-protect to your form, then verify the one-time token on /api/v1/siteverify.',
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
      subheading: 'Block abusive signups without keeping raw personal data or loading third-party trackers.',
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
          description: 'Run checks without saving IP addresses or device logs. Set retention windows per project, or wipe every record for a User ID in one click.'
        },
        {
          tag: 'HMAC-Blinded',
          title: 'Keyed hashes and IP masking',
          description: 'User IDs and device digests are hashed with one-way HMAC-SHA256 before hitting the database. IP addresses are masked automatically or omitted in Zero-Retention mode.'
        },
        {
          tag: 'UU PDP & GDPR',
          title: 'Consent-first and self-hosted',
          description: 'Interactive mode waits for user consent before reading browser signals, and your forms load no third-party CAPTCHA scripts or cross-site cookies.'
        }
      ]
    },
    faq: {
      heading: 'Common questions',
      items: [
        {
          q: 'How does ASTERLYTH work without image puzzles?',
          a: 'Real visitors pass in one click without solving picture grids or distorted text. Behind the scenes, asterlyth.js runs silent browser integrity checks and an async WebCrypto SHA-256 Proof-of-Work challenge in a WebWorker, resolving each request to an allow, challenge, or block verdict.'
        },
        {
          q: "Can't a bot just click the checkbox automatically?",
          a: 'Clicking the box only starts the check; automated scripts still fail the hidden verification behind it. The server validates the browser signals, Proof-of-Work solution, and device correlation before redeeming the single-use token through POST /api/v1/siteverify.'
        },
        {
          q: 'Does it depend on any external CAPTCHA service?',
          a: 'No. Everything runs on your own infrastructure with zero third-party ad networks or external CAPTCHA services. Your browser script (asterlyth.js) and verification API (POST /api/v1/siteverify) are served directly from your ASTERLYTH deployment, using only first-party security tokens—and optional offline MMDB databases so even IP checks need zero outside API calls.'
        },
        {
          q: 'Should I pair it with an edge CDN or WAF in production?',
          a: 'Yes, placing an edge reverse proxy, CDN, or WAF in front of your server absorbs large volumetric DDoS floods before they reach your app. ASTERLYTH then inspects login and signup requests at the application layer to catch automated accounts and spoofed browsers.'
        },
        {
          q: 'How is user data stored and deleted?',
          a: 'You can turn on Zero-Retention mode to skip saving verification logs completely. When logging is enabled, IP addresses are masked to 203.0.xxx.0/24, User IDs and device identifiers are hashed with HMAC-SHA256, old records expire automatically, and any User ID can be erased in one click.'
        }
      ]
    },
    features: {
      heading: 'Four checks, tuned per website',
      subheading:
        'Each website project has its own risk weights and thresholds, so you decide when to allow, review, or block.',
      items: [
        {
          tag: 'browser',
          title: 'Browser Integrity',
          description:
            'Catches headless browsers and tampered environments before a signup form can submit. The asterlyth.js widget inspects WebGL, GPU, OS, and runtime API consistency on the client.'
        },
        {
          tag: 'rate-limit',
          title: 'Proof-of-Work',
          description:
            'Slows down automated bulk signups on a single machine while keeping normal browsers responsive. Each challenge runs an async WebCrypto SHA-256 computation inside a background WebWorker.'
        },
        {
          tag: 'device',
          title: 'Alt Account Detection',
          description:
            'Flags repeat registrations from the same device even when emails change or cookies are cleared. Identifiers are matched using HMAC-SHA256 hardware digests, signed device cookies, and masked subnet history.'
        },
        {
          tag: 'network',
          title: 'VPN and Proxy Blocking',
          description:
            'Identifies VPNs, proxies, Tor exit nodes, and datacenter IP ranges during verification. Lookups run against a local MMDB database when configured or cached IP intelligence responses.'
        }
      ]
    },
    steps: {
      heading: 'Integrate in three steps',
      subheading: 'Works with standard HTML forms or hosted redirect flows.',
      items: [
        {
          step: '01',
          badge: 'ast_live_...',
          title: 'Create a project',
          description:
            'Register your site in the dashboard to isolate its keys and risk thresholds. Each project gets its own Site Key, API Key, and retention policy.'
        },
        {
          step: '02',
          badge: 'asterlyth.js',
          title: 'Add the widget',
          description:
            'Drop one script tag into your login or signup form with zero layout changes. Loading asterlyth.js collects browser signals and writes a single-use token into a hidden form field.'
        },
        {
          step: '03',
          badge: 'POST /api/v1/siteverify',
          title: 'Verify on submit',
          description:
            'Check every form submission on your backend before creating an account or session. Send the token to POST /api/v1/siteverify and allow, require 2FA, or reject based on the verdict.'
        }
      ],
      ctaTitle: 'Create a project and get your keys',
      ctaSubtitle: 'Open the dashboard to register a site, copy your Site Key, and set your risk rules.'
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
                text: 'External IP intelligence lookups are disabled by default and can be enabled per site; when enabled, the full IP may be sent to configured providers such as ProxyCheck.'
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
      btnInit: 'Solving Security Challenge...',
      btnReady: 'Verify Device',
      btnSubmitting: 'Verifying...',
      btnError: 'Verification Unavailable',
      errInit: 'Could not start verification.',
      errInvalidSession: 'Verification session is invalid or expired.',
      errRejected: 'Verification was rejected.',
      errNetwork: 'Network error during verification.',
      riskScore: 'Risk Score',
      footerNote: 'No ad tracking',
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
      widgetTitle: 'ASTGAT Security Verification',
      widgetPrompt: 'Click to verify you are human',
      widgetChecking: 'Verifying device...',
      widgetVerified: 'Verified',
      widgetBlocked: 'Verification blocked or failed. Please try again.',
      widgetRequired: 'Please complete the ASTGAT security verification first.'
    },
    sdkBlindIds: {
      toggleLabel: 'Zero-PII Pre-Blinded IDs (Client-side SHA-256)',
      toggleDesc: 'Hash userId in the browser with SHA-256(siteKey + ":" + userId) before it leaves the client. Raw user IDs never touch Asterlyth servers.',
      badge: 'blinded: true'
    },
    teamAndScopes: {
      scopesTitle: 'API Key Scopes',
      scopesDesc: 'Restrict what this API key can do. Full Access (*) allows all endpoints.',
      scopeFull: 'Full Access (*)',
      scopeFullDesc: 'Unrestricted access to all API v1 endpoints.',
      scopeLiveVerify: 'live_verify',
      scopeLiveVerifyDesc: 'Create sessions, verify tokens, and check IPs.',
      scopeAnalytics: 'read_only_analytics',
      scopeAnalyticsDesc: 'Read verification logs via GET /verifications.',
      scopeErasure: 'erasure_only',
      scopeErasureDesc: 'Erase user records via DELETE /users/:userId.',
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
    shadowLogs: {
      badge: 'Shadow',
      wouldBlock: 'Would Block',
      wouldChallenge: 'Would Challenge'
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
    }
};
