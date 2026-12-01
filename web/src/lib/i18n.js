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
        'ASTERLYTH checks browser integrity, device fingerprints, and VPN traffic through one small SDK and REST API.',
      primaryCta: 'Open Dashboard',
      secondaryCta: 'Quick Start',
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
      heading: 'Drop into any stack',
      subheading: 'Use the embeddable widget on your form, then verify the one-time token on your server.',
      tablistLabel: 'SDK integration examples',
      tabs: [
        { id: 'html', label: 'HTML Form' },
        { id: 'node', label: 'Node.js' },
        { id: 'curl', label: 'cURL' }
      ]
    },
    faq: {
      heading: 'Common questions',
      items: [
        {
          q: 'How does ASTERLYTH work without image puzzles?',
          a: 'Instead of asking visitors to click traffic lights, the widget runs a short SHA-256 Proof-of-Work in a background WebWorker and checks browser APIs, hardware signals, and IP reputation.'
        },
        {
          q: 'Does ASTERLYTH depend on Cloudflare Turnstile or Google reCAPTCHA?',
          a: 'No. ASTERLYTH runs its own verification widget, Proof-of-Work solver, and offline IP database. Your forms do not load third-party CAPTCHA scripts.'
        },
        {
          q: 'Can I set different rules for each website?',
          a: 'Yes. Each website project in the dashboard has its own Site Key, API Key, risk weights, review and block thresholds, allowlist, and log retention period.'
        },
        {
          q: 'How is user data stored and deleted?',
          a: 'ASTERLYTH stores one-way hardware hashes and connection logs per project. You can enable IP octet masking, set automatic retention windows, or erase all records for a User ID in one click.'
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
            'Catches headless browsers, modified browser APIs, and mismatched GPU or OS signals before the form submits.'
        },
        {
          tag: 'rate-limit',
          title: 'Proof-of-Work',
          description:
            'Runs a SHA-256 CPU challenge in a background WebWorker to slow down automated signup bots without blocking the page.'
        },
        {
          tag: 'device',
          title: 'Alt Account Detection',
          description:
            'Matches repeat signups on the same device using hardware hashes, signed device cookies, and per-site IP history.'
        },
        {
          tag: 'network',
          title: 'VPN and Proxy Blocking',
          description:
            'Checks IPs locally against an offline database for VPNs, Tor exits, and datacenter ranges with no external lookup delay.'
        }
      ]
    },
    steps: {
      heading: 'Integrate in three steps',
      subheading: 'Works with standard HTML forms or hosted redirect flows.',
      items: [
        {
          step: '01',
          title: 'Create a project',
          description:
            'Add your website in the dashboard to get a Site Key, an API Key, and default risk rules.'
        },
        {
          step: '02',
          title: 'Add the widget',
          description:
            'Put one script tag inside your login or signup form. It collects signals and fills a hidden token field.'
        },
        {
          step: '03',
          title: 'Verify on submit',
          description:
            'Call siteVerify from your backend and allow the request, ask for 2FA, or reject it based on the returned status.'
        }
      ],
      ctaTitle: 'Ready to protect your forms?',
      ctaSubtitle: 'Open the dashboard to create a project and get your API keys.'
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
        quickStart: 'Quick Start'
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
          'ASTERLYTH Security Cloud ("ASTERLYTH"), operated by Asterax Studio (asterax.xyz), helps website operators detect bots, VPN abuse, and duplicate accounts. This page explains what data ASTERLYTH processes, why it is processed, and how we support compliance with Indonesian and international data protection laws.',
        sections: [
          {
            id: 'data-collected',
            heading: '1. Data we process',
            body: 'When a user completes a verification check on a protected site, ASTERLYTH generates one-way hashes of browser and hardware attributes (such as WebGL renderer, Canvas output, AudioContext, screen size, and CPU count) and records the connection IP address and a signed device cookie. For developer accounts, we store your name, email address, and a salted scrypt password hash.'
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
            heading: '4. Automatic retention, IP masking & consent-first controls',
            body: 'Each website operator sets their own log retention window (90 days by default), which ASTERLYTH enforces automatically via a daily background purge in addition to manual purge from the dashboard. Operators can enable IP masking so the last IPv4 octet or IPv6 suffix is truncated before storage. On hosted /verify pages, no device cookies or browser/hardware signals are collected until the user checks consent and initiates verification; embedded forms also support click-to-verify mode (data-mode="interactive").'
          },
          {
            id: 'indonesia-compliance',
            heading: '5. Indonesian Law Compliance (UU PDP, UU ITE & PP PSTE)',
            body: 'For operators and end users in Indonesia, ASTERLYTH supports compliance with Law No. 27 of 2022 on Personal Data Protection (UU PDP), Law No. 11 of 2008 as amended by Law No. 19 of 2016 and Law No. 1 of 2024 on Electronic Information and Transactions (UU ITE), and Government Regulation No. 71 of 2019 (PP PSTE). Under UU PDP, data subjects may request access, correction, restriction, withdrawal of consent, or erasure through the website operator, who can erase all verification logs and user allowlist entries for a User ID in one click from the dashboard or programmatically via DELETE /api/v1/users/:userId.'
          },
          {
            id: 'international-compliance',
            heading: '6. International Compliance (GDPR, UK GDPR, CCPA/CPRA & PDPA)',
            body: 'For international deployments, ASTERLYTH supports key requirements under the EU GDPR (Regulation 2016/679) and UK GDPR (data minimization via one-way hashes, IP masking, daily automatic retention cleanup, consent-first /verify flow, and Article 17 right to erasure via dashboard or API), the California Consumer Privacy Act / CPRA (no sale or sharing of personal information and right to deletion), and the Singapore Personal Data Protection Act (PDPA) purpose and retention limitation obligations.'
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
          'By using ASTERLYTH Security Cloud (operated by Asterax Studio, https://asterax.xyz), its APIs, SDKs, or Developer Dashboard, you agree to these terms.',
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
      consent: 'I consent to automated device and network verification for this session.',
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
      privacyProcessed: 'One-way hashes of browser and hardware capabilities (WebGL, Canvas, Audio, CPU count) and your IP address to detect bots, VPNs, and duplicate accounts.',
      privacyNeverLabel: 'Never collected:',
      privacyNever: 'Passwords, personal files, browsing history on other sites, contacts, or ad IDs.',
      privacyRetentionLabel: 'Retention and rights:',
      privacyRetention: 'Records are kept according to the site owner policy and can be deleted upon request through the site administrator.'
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
      title: 'Tahan satu perangkat yang membuat banyak akun palsu',
      subtitle:
        'Saat orang yang sama mendaftar berulang kali dari HP atau laptop yang sama, ASTERLYTH mengecek browser, hash perangkat, dan koneksi VPN lewat satu SDK dan REST API.',
      primaryCta: 'Buka Dasbor',
      secondaryCta: 'Mulai Cepat',
      copy: 'Salin',
      copied: 'Disalin',
      outcomes: 'Status',
      demoLabel: 'Coba widget verifikasi',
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
      heading: 'Cocok untuk stack apa saja',
      subheading: 'Pasang widget di form Anda, lalu verifikasi token sekali pakai di server.',
      tablistLabel: 'Contoh integrasi SDK',
      tabs: [
        { id: 'html', label: 'Form HTML' },
        { id: 'node', label: 'Node.js' },
        { id: 'curl', label: 'cURL' }
      ]
    },
    faq: {
      heading: 'Pertanyaan umum',
      items: [
        {
          q: 'Bagaimana ASTERLYTH bekerja tanpa teka-teki gambar?',
          a: 'Alih-alih menyuruh pengunjung memilih gambar lampu lalu lintas, widget menjalankan tantangan Proof-of-Work SHA-256 singkat di WebWorker sambil mengecek API browser, sinyal perangkat, dan reputasi IP.'
        },
        {
          q: 'Apakah ASTERLYTH bergantung pada Cloudflare Turnstile atau Google reCAPTCHA?',
          a: 'Tidak. ASTERLYTH menjalankan widget verifikasi, solver Proof-of-Work, dan database IP offline sendiri. Formulir Anda tidak perlu memuat skrip CAPTCHA pihak ketiga.'
        },
        {
          q: 'Apakah aturan risiko bisa dibedakan per situs?',
          a: 'Bisa. Setiap proyek situs di dasbor memiliki Site Key, API Key, bobot risiko, batas review dan blokir, allowlist, serta masa simpan log sendiri.'
        },
        {
          q: 'Bagaimana data pengguna disimpan dan dihapus?',
          a: 'ASTERLYTH menyimpan hash perangkat satu arah dan log koneksi per proyek. Anda bisa menyamarkan oktet terakhir IP, mengatur lama simpan otomatis, atau menghapus semua data untuk satu User ID dalam sekali klik.'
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
            'Saat pembuat akun palsu memakai headless browser atau mengubah API browser untuk menyamar, ketidakcocokan sinyal GPU dan OS tertangkap sebelum form terkirim.'
        },
        {
          tag: 'rate-limit',
          title: 'Proof-of-Work',
          description:
            'Browser diminta menyelesaikan hitungan SHA-256 singkat di WebWorker. Satu perangkat yang mencoba mendaftar puluhan kali akan melambat, sementara pengguna biasa tetap lancar.'
        },
        {
          tag: 'perangkat',
          title: 'Jejak perangkat yang sama',
          description:
            'Meski email baru dipakai dan cookie dihapus, hash perangkat keras, cookie bertanda tangan, dan riwayat IP per situs tetap mengenali perangkat yang mendaftar berkali-kali.'
        },
        {
          tag: 'jaringan',
          title: 'Cek VPN dan proxy lokal',
          description:
            'Saat perangkat yang sama ganti IP lewat VPN, Tor, atau server datacenter, alamatnya dicek ke database offline tanpa menunggu respons layanan luar.'
        }
      ]
    },
    steps: {
      heading: 'Pasang dalam tiga langkah',
      subheading: 'Cocok untuk formulir HTML biasa maupun alur login redirect.',
      items: [
        {
          step: '01',
          title: 'Buat proyek situs',
          description:
            'Daftarkan situs Anda di dasbor untuk mendapatkan Site Key, API Key, dan aturan risiko bawaan.'
        },
        {
          step: '02',
          title: 'Sisipkan widget',
          description:
            'Tambahkan satu tag script di dalam form login atau daftar. Sinyal akan dikumpulkan otomatis ke input token.'
        },
        {
          step: '03',
          title: 'Cek di backend',
          description:
            'Panggil siteVerify dari server Anda lalu izinkan, minta 2FA, atau tolak permintaan sesuai status yang dikembalikan.'
        }
      ],
      ctaTitle: 'Siap melindungi form Anda?',
      ctaSubtitle: 'Buka dasbor untuk membuat proyek baru dan mengambil API key.'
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
        quickStart: 'Mulai Cepat'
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
          'ASTERLYTH Security Cloud ("ASTERLYTH"), yang dikelola oleh Asterax Studio (asterax.xyz), membantu pemilik situs mendeteksi bot, penyalahgunaan VPN, dan akun ganda. Halaman ini menjelaskan data yang kami proses, tujuannya, serta kepatuhan terhadap peraturan pelindungan data di Indonesia dan internasional.',
        sections: [
          {
            id: 'data-collected',
            heading: '1. Data yang kami proses',
            body: 'Saat pengguna melewati pemeriksaan di situs yang dilindungi, ASTERLYTH membuat hash satu arah dari atribut browser dan perangkat keras (seperti renderer WebGL, output Canvas, AudioContext, ukuran layar, dan jumlah CPU), lalu mencatat alamat IP serta cookie perangkat bertanda tangan. Untuk akun pengembang, kami menyimpan nama, email, dan hash kata sandi scrypt.'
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
            heading: '4. Retensi otomatis, penyamaran IP & kontrol persetujuan',
            body: 'Setiap pemilik situs mengatur lama penyimpanan log sendiri (bawaan 90 hari), yang dijalankan otomatis oleh ASTERLYTH lewat pembersihan harian di latar belakang selain tombol hapus manual di dasbor. Penyamaran IP memotong oktet terakhir IPv4 atau akhiran IPv6 sebelum disimpan. Di halaman /verify, cookie perangkat dan sinyal browser/hardware tidak diambil sebelum pengguna mencentang persetujuan dan menekan tombol verifikasi; formulir embed juga mendukung mode klik-untuk-verifikasi (data-mode="interactive").'
          },
          {
            id: 'indonesia-compliance',
            heading: '5. Kepatuhan Hukum Indonesia (UU PDP, UU ITE & PP PSTE)',
            body: 'Untuk penyelenggara dan pengguna di Indonesia, ASTERLYTH dirancang mendukung kepatuhan terhadap UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP), UU No. 11 Tahun 2008 beserta perubahannya UU No. 19 Tahun 2016 dan UU No. 1 Tahun 2024 tentang Informasi dan Transaksi Elektronik (UU ITE), serta PP No. 71 Tahun 2019 tentang Penyelenggaraan Sistem dan Transaksi Elektronik (PP PSTE). Sesuai UU PDP, subjek data berhak meminta akses, perbaikan, pembatasan, penarikan persetujuan, atau penghapusan data melalui pemilik situs, yang dapat menghapus seluruh log verifikasi dan daftar izin (allowlist) untuk satu User ID lewat dasbor maupun secara otomatis via DELETE /api/v1/users/:userId.'
          },
          {
            id: 'international-compliance',
            heading: '6. Kepatuhan Internasional (GDPR, UK GDPR, CCPA/CPRA & PDPA)',
            body: 'Untuk pengguna dan situs lintas negara, ASTERLYTH mendukung prinsip utama EU GDPR (Regulasi 2016/679) dan UK GDPR (minimalisasi data melalui hash satu arah, penyamaran IP, pembersihan retensi harian otomatis, alur /verify berbasis persetujuan awal, dan hak penghapusan Pasal 17 lewat dasbor atau API), California Consumer Privacy Act / CPRA (tidak menjual atau membagikan data pribadi untuk iklan serta hak penghapusan), dan Singapore Personal Data Protection Act (PDPA) terkait pembatasan tujuan dan masa simpan data.'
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
          'Dengan menggunakan ASTERLYTH Security Cloud (dikelola oleh Asterax Studio, https://asterax.xyz), API, SDK, atau Dasbor Pengembang, Anda menyetujui ketentuan di bawah ini.',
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
      consent: 'Saya menyetujui verifikasi perangkat dan jaringan otomatis untuk sesi ini.',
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
      privacyProcessed: 'Hash satu arah dari kapabilitas browser dan perangkat keras (WebGL, Canvas, Audio, jumlah CPU) serta alamat IP untuk mendeteksi bot, VPN, dan akun ganda.',
      privacyNeverLabel: 'Tidak pernah diambil:',
      privacyNever: 'Kata sandi, file pribadi, riwayat situs lain, kontak, atau ID iklan.',
      privacyRetentionLabel: 'Masa simpan dan hak:',
      privacyRetention: 'Catatan disimpan sesuai kebijakan pemilik situs dan dapat dihapus atas permintaan melalui pengelola situs.'
    }
  }
};
