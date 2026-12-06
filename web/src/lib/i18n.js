import { useEffect, useState } from 'react';

const STORAGE_KEY = 'asterlyth_lang';
const INDONESIA_TIMEZONES = new Set([
  'asia/jakarta',
  'asia/pontianak',
  'asia/makassar',
  'asia/ujung_pandang',
  'asia/jayapura'
]);

export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'id', label: 'Bahasa Indonesia' }
];

export function getInitialLang() {
  if (typeof window === 'undefined') return 'en';

  const queryLang = new URLSearchParams(window.location.search).get('lang')?.toLowerCase();
  if (queryLang === 'id' || queryLang === 'en') return queryLang;

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'id') return saved;
  } catch {}

  const locales = [
    ...(Array.isArray(navigator.languages) ? navigator.languages : []),
    navigator.language || ''
  ].map(v => String(v).toLowerCase());
  if (locales.some(l => l === 'id' || l.startsWith('id-'))) return 'id';

  try {
    const tz = String(Intl.DateTimeFormat().resolvedOptions().timeZone || '').toLowerCase();
    if (INDONESIA_TIMEZONES.has(tz)) return 'id';
  } catch {}

  return 'en';
}

export function useLanguage() {
  const [lang, setLangState] = useState(getInitialLang);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  useEffect(() => {
    const onStorage = e => {
      if (e.key === STORAGE_KEY && (e.newValue === 'en' || e.newValue === 'id')) {
        setLangState(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  function setLang(next) {
    const code = next === 'id' ? 'id' : 'en';
    setLangState(code);
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {}
    if (typeof document !== 'undefined') {
      document.documentElement.lang = code;
    }
  }

  return { lang, setLang, t: TRANSLATIONS[lang] || TRANSLATIONS.en };
}

export const TRANSLATIONS = {
  en: {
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
      lastUpdated: 'Last updated: December 1, 2026',
      tocLabel: 'On this page',
      documentsLabel: 'Legal documents',
      contactHeading: 'Privacy & Legal Contact',
      contactOperator: 'Operated by Asterax Studio',
      contactNote: 'For UU PDP, GDPR, CCPA, or PDPA data requests and security notices:',
      parentLegalLink: 'Asterax Studio Privacy Policy',
      privacy: {
        title: 'Privacy Policy',
        intro:
          'ASTERLYTH, operated by Asterax Studio (asterax.xyz), helps website operators detect bots, VPN abuse, and duplicate accounts. This page explains what data ASTERLYTH processes, why it is processed, and how we support compliance with Indonesian and international data protection laws.',
        sections: [
          {
            id: 'data-collected',
            heading: '1. Data we process',
            body: 'During a verification, ASTERLYTH processes project-scoped pseudonymous identifiers derived from device and browser signals, a signed random device identifier, and the connection IP. By default, logs retain matching identifiers, risk outcomes, CPU core count, and a masked IP; detailed GPU, platform, screen, audio, and browser telemetry is stored only when the site operator enables detailed signal retention. Developer accounts include name, email address, and a salted scrypt password hash.'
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
            body: 'Verification logs are retained for 30 days by default; site operators can choose a period from 1 to 365 days and run a manual purge. IP masking is enabled by default and applies before an IP is written to verification logs; the full IP is still used transiently for the requested check. External IP intelligence lookups are disabled by default and can be enabled per site; when enabled, the full IP may be sent to configured providers such as ProxyCheck. Both the hosted /verify page and embedded widget wait for the user to accept the device and network check before requesting a challenge or collecting browser signals.'
          },
          {
            id: 'indonesia-compliance',
            heading: '5. Indonesian Law Compliance (UU PDP, UU ITE & PP PSTE)',
            body: 'For operators and end users in Indonesia, ASTERLYTH supports compliance with Law No. 27 of 2022 on Personal Data Protection (UU PDP), Law No. 11 of 2008 as amended by Law No. 19 of 2016 and Law No. 1 of 2024 on Electronic Information and Transactions (UU ITE), and Government Regulation No. 71 of 2019 (PP PSTE). Under UU PDP, data subjects may request access, correction, restriction, withdrawal of consent, or erasure through the website operator, who can erase all verification logs and user allowlist entries for a User ID in one click from the dashboard or programmatically via DELETE /api/v1/users/:userId.'
          },
          {
            id: 'international-compliance',
            heading: '6. International Compliance (GDPR, UK GDPR, CCPA/CPRA & PDPA)',
            body: 'ASTERLYTH provides privacy controls such as project-scoped pseudonymous identifiers, configurable log retention, IP masking, optional detailed signal storage, optional external IP lookups, and deletion tools. These controls do not by themselves determine whether a deployment complies with the EU GDPR, UK GDPR, CCPA/CPRA, Singapore PDPA, or other applicable laws; website operators remain responsible for their notices, legal basis, and user requests.'
          },
          {
            id: 'contact',
            heading: '7. Operator & Data Protection Contact',
            body: 'ASTERLYTH is operated by Asterax Studio (https://asterax.xyz). For data subject access, correction, erasure requests, or data protection inquiries under UU PDP, GDPR, CCPA, or PDPA, contact our privacy team at support@asterax.xyz.'
          }
        ]
      },
      terms: {
        title: 'Terms of Service',
        intro:
          'By using ASTERLYTH (operated by Asterax Studio, https://asterax.xyz), its APIs, SDKs, or Developer Dashboard, you agree to these terms.',
        sections: [
          {
            id: 'allowed-use',
            heading: '1. Allowed use',
            body: 'You may use ASTERLYTH for bot mitigation, fraud prevention, and multi-account detection on websites and applications that you own or have written authorization to protect.'
          },
          {
            id: 'credentials',
            heading: '2. Credentials and API keys',
            body: 'Keep your developer login, API keys, and webhook secrets confidential. If an API key is exposed, rotate it immediately from the dashboard.'
          },
          {
            id: 'prohibited-use',
            heading: '3. Prohibited use',
            body: 'Do not use ASTERLYTH for advertising tracking, unlawful surveillance, or any activity that violates Indonesian law (including UU ITE and UU PDP) or applicable international privacy and computer-misuse laws. Do not attempt to overload or disrupt the service.'
          },
          {
            id: 'operator-responsibility',
            heading: '4. Operator compliance, consent & erasure API',
            body: 'As the website operator (data controller), you are responsible for disclosing security verification in your privacy notice, choosing an appropriate widget mode (such as click-to-verify data-mode="interactive" where prior consent is required), and fulfilling end-user erasure requests using the dashboard or DELETE /api/v1/users/:userId (asterlyth.deleteUser) under UU PDP, GDPR, CCPA, or local law.'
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
        resolvedSuccess: 'Abuse flag updated.'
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
    }
  },
  id: {
    nav: {
      features: 'Fitur',
      howItWorks: 'Cara Kerja',
      sdk: 'SDK',
      faq: 'FAQ',
      dashboard: 'Dasbor',
      openDashboard: 'Buka Dasbor',
      menu: 'Menu',
      backHome: 'Kembali ke Beranda'
    },
    hero: {
      eyebrow: 'Widget form + REST API',
      title: 'Tahan akun palsu dan VPN saat pendaftaran.',
      subtitle:
        'Tangkap headless browser, perangkat berulang, dan pendaftaran VPN lewat satu widget ringan dan REST API.',
      primaryCta: 'Buka Dasbor',
      secondaryCta: 'Mulai Cepat',
      statusPill: 'Gateway Aktif · Stateless & Terenkripsi HMAC',
      telemetryVerified: 'Terverifikasi',
      telemetryBlocked: 'Diblokir',
      telemetryPrivacy: 'Zero-PII',
      telemetryPrivacyValue: 'HMAC-SHA256',
      inspectorWidgetLabel: 'Widget Tertanam',
      inspectorResponseLabel: 'POST /api/v1/siteverify',
      inspectorCopyPayload: 'Salin JSON',
      copy: 'Salin',
      copied: 'Disalin',
      outcomes: 'Status',
      demoLabel: 'Pratinjau widget langsung',
      demoIdle: 'Verifikasi Anda bukan bot',
      demoChecking: 'Memeriksa browser...',
      demoPassed: 'Terverifikasi',
      demoReview: 'Perlu tinjauan (2FA)',
      demoBlocked: 'Diblokir',
      demoReset: 'Ulangi',
      demoHint: 'Pilih skenario di atas, lalu klik kotak untuk melihat hasil skornya.',
      demoScenariosLabel: 'Skenario simulasi',
      demoScenarios: [
        { id: 'normal', label: 'Normal', status: 'passed', riskScore: 0, signals: 'clean_session' },
        { id: 'repeat', label: 'Akun ke-3', status: 'review', riskScore: 55, signals: 'device_hash_seen (3x)' },
        { id: 'bot', label: 'Bot + VPN', status: 'blocked', riskScore: 90, signals: 'headless_browser, datacenter_ip' }
      ]
    },
    sdkTabs: {
      heading: 'Pasang di form mana saja',
      subheading: 'Tambahkan tag script dan data-asterlyth-protect di form Anda, lalu verifikasi token sekali pakai lewat /api/v1/siteverify.',
      tablistLabel: 'Contoh integrasi SDK',
      tabs: [
        { id: 'html', label: '2-Line Form Guard' },
        { id: 'node', label: 'Node.js' },
        { id: 'curl', label: 'cURL (/siteverify)' }
      ]
    },
    privacyBento: {
      eyebrow: 'Privasi & Pengelolaan Data',
      heading: 'Siap untuk UU PDP dan GDPR',
      subheading: 'Blokir pendaftaran bermasalah tanpa menyimpan data pribadi mentah atau memuat pelacak pihak ketiga.',
      pipeline: {
        label: 'Alur penyimpanan',
        modeHmac: 'Masked + HMAC',
        modeZero: 'Zero-Retention',
        incomingLabel: 'Sinyal masuk',
        persistedLabel: 'Tulis ke database',
        hmacBadge: 'HMAC-SHA256',
        zeroBadge: 'Di memori saja',
        hmacStatus: '1 baris ditulis · data mentah dibuang',
        zeroStatus: '0 baris disimpan · keputusan stateless',
        omitted: 'tidak disimpan'
      },
      cards: [
        {
          tag: 'Zero-Retention',
          title: 'Mode stateless',
          description: 'Jalankan verifikasi tanpa menyimpan alamat IP atau log perangkat. Atur masa simpan per proyek, atau hapus semua data untuk satu User ID dalam sekali klik.'
        },
        {
          tag: 'HMAC-Blinded',
          title: 'Hash berkunci dan penyamaran IP',
          description: 'User ID dan sidik perangkat di-hash satu arah dengan HMAC-SHA256 sebelum masuk database. Alamat IP disamarkan otomatis atau tidak disimpan sama sekali di mode Zero-Retention.'
        },
        {
          tag: 'UU PDP & GDPR',
          title: 'Minta izin dulu, self-hosted',
          description: 'Mode interaktif menunggu persetujuan pengguna sebelum membaca sinyal browser, tanpa skrip CAPTCHA pihak ketiga atau cookie lintas situs.'
        }
      ]
    },
    faq: {
      heading: 'Pertanyaan umum',
      items: [
        {
          q: 'Bagaimana ASTERLYTH bekerja tanpa teka-teki gambar?',
          a: 'Pengunjung asli cukup satu klik tanpa perlu memilih kotak gambar atau membaca teks miring. Di balik layar, asterlyth.js memeriksa keaslian browser dan menjalankan Proof-of-Work SHA-256 WebCrypto secara asinkron di WebWorker untuk menentukan keputusan allow, challenge, atau block.'
        },
        {
          q: 'Bukankah bot bisa mengklik kotak centang secara otomatis?',
          a: 'Mengklik kotak hanya memulai pemeriksaan, sehingga skrip otomatis tetap gagal pada validasi tersembunyi di belakangnya. Server memverifikasi sinyal browser, hasil Proof-of-Work, dan korelasi perangkat sebelum menukar token sekali pakai melalui POST /api/v1/siteverify.'
        },
        {
          q: 'Apakah layanan ini bergantung pada pihak ketiga?',
          a: 'Tidak. Semuanya berjalan di server Anda sendiri, tanpa layanan CAPTCHA eksternal atau jaringan iklan. Skrip asterlyth.js dan API POST /api/v1/siteverify dimuat langsung dari server ASTERLYTH Anda, hanya memakai token keamanan pihak pertama—dan bisa pakai database MMDB lokal agar cek IP tidak perlu memanggil API luar.'
        },
        {
          q: 'Apakah perlu dipasangkan dengan CDN atau WAF di produksi?',
          a: 'Ya, memasang reverse proxy, CDN, atau WAF di depan server membantu meredam banjir trafik DDoS sebelum menyentuh aplikasi Anda. ASTERLYTH kemudian menjaga endpoint login dan pendaftaran di lapisan aplikasi untuk menyaring akun otomatis dan browser palsu.'
        },
        {
          q: 'Bagaimana data pengguna disimpan dan dihapus?',
          a: 'Anda dapat mengaktifkan mode Zero-Retention agar log verifikasi tidak disimpan sama sekali. Saat pencatatan aktif, alamat IP disamarkan menjadi 203.0.xxx.0/24, User ID dan pengenal perangkat di-hash memakai HMAC-SHA256, log kedaluwarsa otomatis, dan data per User ID bisa dihapus dalam satu klik.'
        }
      ]
    },
    features: {
      heading: 'Empat cek sebelum akun baru dibuat',
      subheading:
        'Bobot risiko dan batas blokir diatur per situs. Anda yang menentukan pendaftaran mana yang lolos, perlu ditinjau, atau ditolak.',
      items: [
        {
          tag: 'browser',
          title: 'Cek browser asli',
          description:
            'Menangkap headless browser dan lingkungan yang dimodifikasi sebelum form pendaftaran terkirim. Widget asterlyth.js memeriksa keselarasan sinyal WebGL, GPU, OS, dan API runtime langsung di sisi klien.'
        },
        {
          tag: 'rate-limit',
          title: 'Proof-of-Work',
          description:
            'Memperlambat pendaftaran massal dari satu perangkat tanpa membuat browser pengguna biasa terasa berat. Setiap tantangan menjalankan hitungan SHA-256 WebCrypto asinkron di dalam WebWorker latar belakang.'
        },
        {
          tag: 'perangkat',
          title: 'Jejak perangkat yang sama',
          description:
            'Mengenali pendaftaran berulang dari perangkat yang sama meski memakai email baru atau menghapus cookie. Pencocokan memakai digest perangkat keras HMAC-SHA256, cookie bertanda tangan, dan riwayat subnet tersamar.'
        },
        {
          tag: 'jaringan',
          title: 'Cek VPN dan proxy',
          description:
            'Mendeteksi VPN, proxy, node keluar Tor, dan rentang IP datacenter saat verifikasi berlangsung. Pemeriksaan memakai database MMDB lokal bila dikonfigurasi atau hasil intelijen IP yang sudah di-cache.'
        }
      ]
    },
    steps: {
      heading: 'Pasang dalam tiga langkah',
      subheading: 'Cocok untuk formulir HTML biasa maupun alur login redirect.',
      items: [
        {
          step: '01',
          badge: 'ast_live_...',
          title: 'Buat proyek situs',
          description:
            'Daftarkan situs Anda di dasbor untuk memisahkan kunci akses dan aturan risikonya. Setiap proyek memperoleh Site Key, API Key, dan kebijakan simpan data tersendiri.'
        },
        {
          step: '02',
          badge: 'asterlyth.js',
          title: 'Sisipkan widget',
          description:
            'Pasang satu tag script di dalam form login atau daftar tanpa mengubah tata letak halaman. Skrip asterlyth.js mengumpulkan sinyal browser dan mengisi token sekali pakai ke input tersembunyi.'
        },
        {
          step: '03',
          badge: 'POST /api/v1/siteverify',
          title: 'Cek di backend',
          description:
            'Validasi setiap pengiriman form di server Anda sebelum akun atau sesi dibuat. Kirim token ke POST /api/v1/siteverify lalu izinkan, minta 2FA, atau tolak sesuai status keputusan.'
        }
      ],
      ctaTitle: 'Buat proyek dan ambil API key',
      ctaSubtitle: 'Buka dasbor untuk mendaftarkan situs, menyalin Site Key, dan mengatur aturan risiko.'
    },
    footer: {
      dashboard: 'Dasbor',
      columns: {
        gettingStarted: 'Mulai',
        developers: 'Pengembang',
        legal: 'Hukum',
        resources: 'Lainnya'
      },
      links: {
        createAccount: 'Buat Akun',
        signIn: 'Masuk',
        features: 'Fitur',
        howItWorks: 'Cara Kerja',
        sdkIntegration: 'Integrasi SDK',
        restApi: 'REST API',
        hostedVerify: 'Halaman Verifikasi',
        status: 'Status Layanan',
        privacyPolicy: 'Kebijakan Privasi',
        termsOfService: 'Ketentuan Layanan',
        dataProtection: 'Penyimpanan Data',
        quickStart: 'Mulai Cepat',
        discord: 'Komunitas Discord'
      },
      languageLabel: 'Bahasa',
      copyright: 'Asterax Studio.'
    },
    legal: {
      lastUpdated: 'Terakhir diperbarui: 1 Desember 2026',
      tocLabel: 'Di halaman ini',
      documentsLabel: 'Dokumen hukum',
      contactHeading: 'Kontak Privasi & Hukum',
      contactOperator: 'Dikelola oleh Asterax Studio',
      contactNote: 'Untuk permintaan data UU PDP, GDPR, CCPA, PDPA, atau pelaporan keamanan:',
      parentLegalLink: 'Kebijakan Privasi Asterax Studio',
      privacy: {
        title: 'Kebijakan Privasi',
        intro:
          'ASTERLYTH, yang dikelola oleh Asterax Studio (asterax.xyz), membantu pemilik situs mendeteksi bot, penyalahgunaan VPN, dan akun ganda. Halaman ini menjelaskan data yang kami proses, tujuannya, serta kepatuhan terhadap peraturan pelindungan data di Indonesia dan internasional.',
        sections: [
          {
            id: 'data-collected',
            heading: '1. Data yang kami proses',
            body: 'Saat verifikasi berlangsung, ASTERLYTH memproses pengenal pseudonim per situs yang diturunkan dari sinyal perangkat dan browser, pengenal perangkat acak bertanda tangan, serta alamat IP. Secara bawaan, log menyimpan pengenal pencocokan, hasil risiko, jumlah inti CPU, dan IP yang disamarkan; rincian GPU, platform, layar, audio, dan browser hanya disimpan jika pemilik situs mengaktifkan penyimpanan sinyal terperinci. Akun pengembang mencakup nama, email, dan hash kata sandi scrypt bersalt.'
          },
          {
            id: 'data-not-collected',
            heading: '2. Data yang tidak kami kumpulkan',
            body: 'ASTERLYTH tidak mengambil kata sandi pengguna akhir, file lokal, kontak, riwayat kunjungan di situs lain, ataupun ID iklan. Kami tidak menjual atau membagikan data verifikasi untuk pelacakan iklan lintas situs.'
          },
          {
            id: 'purpose',
            heading: '3. Peran dan kegunaan data',
            body: 'ASTERLYTH bertindak sebagai prosesor data atas nama pemilik situs (pengendali data) semata-mata untuk menandai bot otomatis, koneksi VPN atau Tor, browser yang dimanipulasi, dan pendaftaran berulang dari perangkat yang sama.'
          },
          {
            id: 'data-protection',
            heading: '4. Retensi, pemrosesan IP & persetujuan',
            body: 'Log verifikasi disimpan selama 30 hari secara bawaan; pemilik situs dapat memilih masa simpan 1–365 hari dan menjalankan penghapusan manual. Penyamaran IP aktif secara bawaan dan diterapkan sebelum IP ditulis ke log verifikasi; IP lengkap tetap digunakan sementara untuk pemeriksaan. Pencarian intelijen IP eksternal nonaktif secara bawaan dan dapat diaktifkan per situs; jika aktif, IP lengkap dapat dikirim ke penyedia yang dikonfigurasi seperti ProxyCheck. Halaman /verify dan widget embed menunggu persetujuan pengguna sebelum meminta tantangan atau mengambil sinyal browser.'
          },
          {
            id: 'indonesia-compliance',
            heading: '5. Kepatuhan Hukum Indonesia (UU PDP, UU ITE & PP PSTE)',
            body: 'Untuk penyelenggara dan pengguna di Indonesia, ASTERLYTH dirancang mendukung kepatuhan terhadap UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP), UU No. 11 Tahun 2008 beserta perubahannya UU No. 19 Tahun 2016 dan UU No. 1 Tahun 2024 tentang Informasi dan Transaksi Elektronik (UU ITE), serta PP No. 71 Tahun 2019 tentang Penyelenggaraan Sistem dan Transaksi Elektronik (PP PSTE). Sesuai UU PDP, subjek data berhak meminta akses, perbaikan, pembatasan, penarikan persetujuan, atau penghapusan data melalui pemilik situs, yang dapat menghapus seluruh log verifikasi dan daftar izin (allowlist) untuk satu User ID lewat dasbor maupun secara otomatis via DELETE /api/v1/users/:userId.'
          },
          {
            id: 'international-compliance',
            heading: '6. Kepatuhan Internasional (GDPR, UK GDPR, CCPA/CPRA & PDPA)',
            body: 'ASTERLYTH menyediakan kontrol privasi seperti pengenal pseudonim per situs, retensi log yang dapat diatur, penyamaran IP, penyimpanan sinyal terperinci yang opsional, pencarian IP eksternal yang opsional, dan alat penghapusan. Kontrol ini tidak dengan sendirinya menentukan kepatuhan terhadap EU GDPR, UK GDPR, CCPA/CPRA, Singapore PDPA, atau hukum lain; pemilik situs tetap bertanggung jawab atas pemberitahuan, dasar pemrosesan, dan permintaan pengguna.'
          },
          {
            id: 'contact',
            heading: '7. Pengelola & Kontak Pelindungan Data',
            body: 'ASTERLYTH berada di bawah naungan Asterax Studio (https://asterax.xyz). Untuk permintaan akses, perbaikan, penghapusan data pribadi, atau pertanyaan pelindungan data berdasarkan UU PDP, GDPR, CCPA, maupun PDPA, silakan hubungi kami melalui email support@asterax.xyz.'
          }
        ]
      },
      terms: {
        title: 'Ketentuan Layanan',
        intro:
          'Dengan menggunakan ASTERLYTH (dikelola oleh Asterax Studio, https://asterax.xyz), API, SDK, atau Dasbor Pengembang, Anda menyetujui ketentuan di bawah ini.',
        sections: [
          {
            id: 'allowed-use',
            heading: '1. Penggunaan yang diizinkan',
            body: 'Anda dapat memakai ASTERLYTH untuk menahan bot, mencegah penyalahgunaan, dan mendeteksi akun ganda di situs atau aplikasi yang Anda miliki atau berhak Anda lindungi secara sah.'
          },
          {
            id: 'credentials',
            heading: '2. Keamanan akun dan API key',
            body: 'Jaga kerahasiaan akun pengembang, API key, dan webhook secret Anda. Jika API key bocor, segera ganti lewat fitur rotasi di dasbor.'
          },
          {
            id: 'prohibited-use',
            heading: '3. Larangan penggunaan',
            body: 'Jangan gunakan ASTERLYTH untuk pelacakan iklan, pengawasan tanpa dasar hukum, atau tindakan yang melanggar hukum Indonesia (termasuk UU ITE dan UU PDP) maupun aturan privasi dan keamanan siber internasional. Jangan mencoba membebani atau mengganggu layanan.'
          },
          {
            id: 'operator-responsibility',
            heading: '4. Kewajiban pemilik situs, persetujuan & API penghapusan',
            body: 'Sebagai pemilik situs (pengendali data), Anda bertanggung jawab mencantumkan pemberitahuan privasi terkait verifikasi keamanan, memilih mode widget yang sesuai (seperti data-mode="interactive" bila persetujuan awal diperlukan), serta memenuhi permintaan penghapusan data pengguna melalui dasbor atau DELETE /api/v1/users/:userId (asterlyth.deleteUser) sesuai UU PDP, GDPR, CCPA, atau hukum setempat.'
          },
          {
            id: 'no-warranty',
            heading: '5. Tanpa jaminan & batas tanggung jawab',
            body: 'ASTERLYTH disediakan apa adanya. Skor risiko dan hasil cek IP bersifat sinyal teknis untuk membantu backend Anda; keputusan akhir untuk mengizinkan, meninjau, atau memblokir pengguna tetap berada di tangan Anda.'
          },
          {
            id: 'governing-law',
            heading: '6. Hukum yang berlaku, penangguhan & kontak',
            body: 'Ketentuan ini tunduk pada hukum Republik Indonesia tanpa mengurangi hak wajib pelindungan data atau konsumen yang berlaku di yurisdiksi pengguna. Asterax Studio dapat menangguhkan akun yang menyalahgunakan batas layanan atau melanggar ketentuan ini. Untuk pertanyaan hukum atau kepatuhan, hubungi support@asterax.xyz.'
          }
        ]
      }
    },
    verify: {
      title: 'Verifikasi Perangkat dan Jaringan',
      subtitle: 'Kami memeriksa keaslian browser, menjalankan tantangan Proof-of-Work singkat, dan mengecek koneksi VPN atau proxy sebelum memberi akses.',
      checksHeading: 'Yang diperiksa',
      check1: 'Proof-of-Work SHA-256 dan keaslian API browser',
      check2: 'Sinyal perangkat keras serta deteksi VPN atau proxy',
      consent: 'Saya setuju perangkat dan jaringan diperiksa untuk mencegah bot dan akun berulang.',
      btnInit: 'Menyelesaikan Tantangan Keamanan...',
      btnReady: 'Verifikasi Perangkat',
      btnSubmitting: 'Memverifikasi...',
      btnError: 'Verifikasi Tidak Tersedia',
      errInit: 'Gagal memulai verifikasi.',
      errInvalidSession: 'Sesi verifikasi tidak valid atau sudah kedaluwarsa.',
      errRejected: 'Verifikasi ditolak.',
      errNetwork: 'Gangguan jaringan saat memverifikasi.',
      riskScore: 'Skor Risiko',
      footerNote: 'Tanpa pelacakan iklan',
      privacySummary: 'Privasi & Data',
      privacyProcessedLabel: 'Data yang diproses:',
      privacyProcessed: 'Pengenal pencocokan per situs dan hasil risiko. Rincian perangkat tidak disimpan kecuali pemilik situs mengaktifkannya; IP disamarkan di log secara bawaan.',
      privacyNeverLabel: 'Tidak pernah diambil:',
      privacyNever: 'Kata sandi, file pribadi, riwayat situs lain, kontak, atau ID iklan.',
      privacyRetentionLabel: 'Masa simpan dan hak:',
      privacyRetention: 'Log disimpan sesuai kebijakan pemilik situs dan dapat dihapus atas permintaan melalui pengelola situs. Pencarian IP eksternal bersifat opsional.'
    },
    overview: {
      charts: {
        dailyActivity: 'Aktivitas harian',
        days: 'hari',
        daysShort: 'h',
        verificationVolume: 'Volume Verifikasi',
        verificationActivity: 'Aktivitas Verifikasi',
        checksPerDay: 'Jumlah cek per hari',
        averageRiskScore: 'Rata-rata Skor Risiko',
        overallAvg: 'Rata-rata total',
        overallAvgRisk: 'Rata-rata risiko',
        flaggedAndBlocked: 'Ditinjau & Diblokir',
        dailyThreatCount: 'Jumlah tinjau + blokir harian',
        riskTab: 'Skor',
        threatsTab: 'Blokir',
        verifications: 'Verifikasi',
        passed: 'Lolos',
        review: 'Tinjau',
        blocked: 'Diblokir',
        flaggedBlocked: 'Tinjau / Blokir',
        avgRisk: 'Rata-rata Skor Risiko',
        noData: 'Belum ada cek'
      }
    },
    admin: {
      abuseQueue: {
        tab: 'Antrean Penyalahgunaan',
        title: 'Antrean Tinjauan Penyalahgunaan Platform',
        subtitle: 'Perilaku tenant mencurigakan yang terdeteksi otomatis. Akun tidak pernah disuspend otomatis; perlu tinjauan admin.',
        statusOpen: 'Terbuka',
        statusDismissed: 'Diabaikan',
        statusThrottled: 'Dibatasi',
        statusSuspended: 'Disuspend',
        statusAll: 'Semua',
        empty: 'Tidak ada flag penyalahgunaan untuk filter ini.',
        loading: 'Memuat antrean penyalahgunaan…',
        developer: 'Developer',
        project: 'Proyek',
        flagType: 'Flag',
        severity: 'Tingkat',
        metrics: 'Bukti & Metrik',
        status: 'Status',
        actions: 'Aksi',
        dismiss: 'Abaikan',
        throttle: 'Batasi',
        suspend: 'Suspend',
        resolvedSuccess: 'Flag penyalahgunaan diperbarui.'
      }
    },
    emailVerification: {
      bannerTitle: 'Verifikasi alamat email Anda',
      bannerBody: 'Konfirmasi alamat email Anda untuk mengaktifkan pembuatan proyek dan API key.',
      resendButton: 'Kirim ulang email verifikasi',
      resendingButton: 'Mengirim...',
      resendSuccess: 'Email verifikasi telah dikirim. Silakan periksa kotak masuk Anda.',
      verifySuccess: 'Email terverifikasi! Anda sekarang dapat membuat proyek dan API key.',
      verifyInvalid: 'Tautan verifikasi tidak valid atau telah kedaluwarsa.',
      gateNotice: 'Verifikasi alamat email Anda terlebih dahulu untuk membuat proyek atau API key.',
      widgetTitle: 'Verifikasi Keamanan ASTGAT',
      widgetPrompt: 'Klik untuk memverifikasi bahwa Anda manusia',
      widgetChecking: 'Memverifikasi perangkat...',
      widgetVerified: 'Terverifikasi',
      widgetBlocked: 'Verifikasi diblokir atau gagal. Silakan coba lagi.',
      widgetRequired: 'Selesaikan verifikasi keamanan ASTGAT terlebih dahulu.'
    }
  }
};
