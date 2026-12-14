export default {
    common: {
      loading: 'Memuat Asterlyth...'
    },
    nav: {
      features: 'Fitur',
      howItWorks: 'Cara Kerja',
      sdk: 'SDK',
      faq: 'FAQ',
      docs: 'Dokumentasi',
      security: 'Keamanan',
      dashboard: 'Dasbor',
      openDashboard: 'Buka Dasbor',
      menu: 'Menu',
      backHome: 'Kembali ke Beranda'
    },
    hero: {
      eyebrow: 'Widget form + REST API',
      title: 'Tahan akun palsu dan VPN saat pendaftaran.',
      subtitle:
        'Skor browser, perangkat, dan jaringan secara senyap dengan proof-of-work ringan—tanpa teka-teki gambar, tanpa menyimpan PII mentah.',
      primaryCta: 'Buka Dasbor',
      secondaryCta: 'Mulai Cepat',
      telemetryTotal: 'Verifikasi',
      telemetryPassed: 'Lolos',
      telemetryReview: 'Tinjauan',
      telemetryBlocked: 'Diblokir',
      telemetryPrivacy: 'Pseudonymized',
      telemetryPrivacyValue: 'HMAC-SHA256',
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
      subheading: 'Pasang widget di form, lalu verifikasi token di backend.',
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
      subheading: 'Blokir pendaftaran bermasalah tanpa menyimpan data pribadi.',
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
          description: 'Verifikasi pengguna tanpa menyimpan IP atau log perangkat.'
        },
        {
          tag: 'HMAC-Blinded',
          title: 'Hash berkunci dan penyamaran IP',
          description: 'Pengenal di-hash dan IP disamarkan sebelum disimpan.'
        },
        {
          tag: 'UU PDP & GDPR',
          title: 'Minta izin dulu, self-hosted',
          description: 'Tanpa skrip iklan atau cookie pelacak lintas situs.'
        }
      ]
    },
    faq: {
      heading: 'Pertanyaan umum',
      items: [
        {
          q: 'Bagaimana ASTERLYTH bekerja tanpa teka-teki gambar?',
          a: 'Pengunjung lolos satu klik; pemeriksaan tersembunyi menyaring bot.'
        },
        {
          q: 'Bukankah bot bisa mengklik kotak centang secara otomatis?',
          a: 'Cek tersembunyi menggagalkan bot sebelum token ditukar.'
        },
        {
          q: 'Apakah layanan ini bergantung pada pihak ketiga?',
          a: 'Tidak. Semua berjalan mandiri tanpa pelacak pihak ketiga.'
        },
        {
          q: 'Apakah perlu dipasangkan dengan CDN atau WAF di produksi?',
          a: 'Ya. CDN meredam DDoS; ASTERLYTH menyaring pendaftaran palsu.'
        },
        {
          q: 'Bagaimana data pengguna disimpan dan dihapus?',
          a: 'IP disamarkan, ID di-hash, dan data terhapus satu klik.'
        }
      ]
    },
    features: {
      heading: 'Empat cek sebelum akun baru dibuat',
      subheading: 'Atur aturan risiko terpisah untuk tiap situs.',
      items: [
        {
          tag: 'browser',
          title: 'Cek browser asli',
          description: 'Tahan headless browser dan lingkungan palsu saat daftar.'
        },
        {
          tag: 'rate-limit',
          title: 'Tantangan adaptif',
          description: 'Perlambat pendaftaran massal tanpa menghambat pengguna asli.'
        },
        {
          tag: 'perangkat',
          title: 'Jejak perangkat yang sama',
          description: 'Tangkap akun berulang meski cookie dihapus.'
        },
        {
          tag: 'jaringan',
          title: 'Cek VPN dan proxy',
          description: 'Blokir VPN, proxy, Tor, dan IP datacenter.'
        }
      ]
    },
    steps: {
      heading: 'Pasang dalam tiga langkah',
      subheading: 'Cocok untuk form HTML atau redirect.',
      items: [
        {
          step: '01',
          badge: 'ast_live_...',
          title: 'Buat proyek situs',
          description: 'Daftarkan situs untuk mendapat kunci dan aturan terpisah.'
        },
        {
          step: '02',
          badge: 'asterlyth.js',
          title: 'Sisipkan widget',
          description: 'Pasang satu tag script di form daftar.'
        },
        {
          step: '03',
          badge: 'POST /api/v1/siteverify',
          title: 'Cek di backend',
          description: 'Validasi token di server sebelum membuat akun.'
        }
      ],
      ctaTitle: 'Siap menahan akun palsu dalam dua baris?',
      ctaSubtitle: 'Buat proyek di dasbor, salin site key Anda, dan verifikasi token di backend.'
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
        docs: 'Dokumentasi',
        security: 'Arsitektur Keamanan',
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
      lastUpdated: 'Terakhir diperbarui: 6 Desember 2026',
      tocLabel: 'Di halaman ini',
      documentsLabel: 'Dokumen hukum',
      contactHeading: 'Kontak Privasi & Hukum',
      contactOperator: 'Dikelola oleh Asterax Studio',
      contactNote: 'Untuk permintaan data UU PDP, GDPR, CCPA, PDPA, atau pelaporan keamanan:',
      parentLegalLink: 'Kebijakan Privasi Asterax Studio',
      privacy: {
        title: 'Kebijakan Privasi',
        summaryTitle: 'Ringkasan singkat',
        summaryItems: [
          { label: 'Tanpa pelacakan iklan', detail: 'Kami tidak mengambil kata sandi, kontak, riwayat kunjungan, atau ID iklan.' },
          { label: 'Privasi bawaan', detail: 'Penyamaran IP dan retensi 30 hari aktif secara bawaan.' },
          { label: 'Hapus satu klik', detail: 'Pemilik situs dapat menghapus data User ID lewat dasbor atau API.' },
          { label: 'Infrastruktur netral', detail: 'Hanya kategori hosting, basis data, dan email transaksional terenkripsi.' }
        ],
        intro:
          'ASTERLYTH, yang dikelola oleh Asterax Studio (asterax.xyz), membantu pemilik situs mendeteksi bot, penyalahgunaan VPN, dan akun ganda. Halaman ini menjelaskan data yang kami proses, tujuannya, serta kepatuhan terhadap peraturan pelindungan data di Indonesia dan internasional.',
        sections: [
          {
            id: 'data-collected',
            heading: '1. Data yang kami proses',
            body: 'Kami hanya memproses sinyal teknis minimum yang diperlukan untuk mitigasi bot dan keamanan akun pengembang:',
            bullets: [
              {
                label: 'Sinyal verifikasi',
                text: 'Pengenal pseudonim per situs yang diturunkan dari sinyal perangkat dan browser, pengenal perangkat acak bertanda tangan, serta alamat IP.'
              },
              {
                label: 'Penyimpanan log bawaan',
                text: 'Pengenal pencocokan, hasil risiko, jumlah inti CPU, dan IP yang disamarkan; rincian GPU, platform, layar, audio, dan browser hanya disimpan jika pemilik situs mengaktifkan penyimpanan sinyal terperinci.'
              },
              {
                label: 'Akun pengembang',
                text: 'Nama, alamat email, status verifikasi email, hasil pemeriksaan domain email sekali pakai (disposable), hash SHA-256 satu arah untuk token verifikasi maupun reset kata sandi, serta hash kata sandi scrypt bersalt.'
              }
            ]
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
            body: 'Pemilik situs mengendalikan masa simpan telemetri verifikasi dan kapan pencarian eksternal dijalankan:',
            bullets: [
              {
                label: 'Retensi dapat diatur',
                text: 'Log verifikasi disimpan selama 30 hari secara bawaan; pemilik situs dapat memilih masa simpan 1–365 hari dan menjalankan penghapusan manual.'
              },
              {
                label: 'Penyamaran IP bawaan',
                text: 'Penyamaran IP aktif secara bawaan dan diterapkan sebelum IP ditulis ke log verifikasi; IP lengkap tetap digunakan sementara untuk pemeriksaan.'
              },
              {
                label: 'Pencarian IP opsional',
                text: 'Pencarian intelijen IP eksternal nonaktif secara bawaan dan dapat diaktifkan per situs; jika aktif, alamat IP koneksi dapat diperiksa melalui penyedia intelijen IP yang dikonfigurasi.'
              },
              {
                label: 'Gerbang persetujuan eksplisit',
                text: 'Halaman /verify dan widget embed menunggu persetujuan pengguna sebelum meminta tantangan atau mengambil sinyal browser.'
              }
            ]
          },
          {
            id: 'indonesia-compliance',
            heading: '5. Kepatuhan Hukum Indonesia (UU PDP, PP No. 33/2026, UU ITE & PP PSTE)',
            body: 'Untuk penyelenggara dan pengguna di Indonesia, ASTERLYTH mendukung kepatuhan terhadap regulasi pelindungan data pribadi dan transaksi elektronik:',
            bullets: [
              {
                label: 'Kerangka hukum',
                text: 'Mendukung UU No. 27/2022 (UU PDP), PP No. 33/2026, UU ITE beserta perubahannya, dan PP PSTE (PP No. 71/2019).'
              },
              {
                label: 'Kewajiban kontrak',
                text: 'Data akun pengembang diproses khusus untuk akses dasbor dan notifikasi keamanan, terpisah dari persetujuan opsional atau pemasaran.'
              },
              {
                label: 'Notifikasi insiden 72 jam',
                text: 'Pemberitahuan tertulis insiden kegagalan pelindungan data disampaikan paling lambat 3 × 24 jam (72 jam) sesuai Pasal 46 UU PDP.'
              },
              {
                label: 'Hak subjek data',
                text: 'Pemilik situs dapat menghapus seluruh log verifikasi dan allowlist untuk satu User ID dalam satu klik atau via DELETE /api/v1/users/:userId.'
              }
            ]
          },
          {
            id: 'subprocessors-transfers',
            heading: '6. Subprosesor & Transfer Data Lintas Batas',
            body: 'Untuk mengoperasikan ASTERLYTH secara andal, kami menggunakan subprosesor infrastruktur pihak ketiga dalam kategori fungsional berikut:',
            bullets: [
              {
                label: 'Kategori infrastruktur',
                text: 'Infrastruktur cloud hosting dan edge, penyedia basis data cloud terkelola, serta layanan pengiriman email transaksional.'
              },
              {
                label: 'Pengamanan lintas batas',
                text: 'Transfer internasional dilindungi dengan enkripsi saat transit maupun penyimpanan serta pengamanan kontraktual pelindungan data.'
              }
            ]
          },
          {
            id: 'international-compliance',
            heading: '7. Kepatuhan Internasional (GDPR, UK GDPR, CCPA/CPRA & PDPA)',
            body: 'ASTERLYTH menyediakan kontrol privasi bawaan untuk membantu kepatuhan terhadap hukum pelindungan data internasional:',
            bullets: [
              {
                label: 'Kontrol bawaan',
                text: 'Pengenal pseudonim per situs, retensi fleksibel atau mode Zero-Retention, penyamaran IP, pencarian IP opsional, dan alat penghapusan.'
              },
              {
                label: 'Tanggung jawab pengendali',
                text: 'Pemilik situs tetap bertanggung jawab atas pemberitahuan privasi, dasar pemrosesan, dan permintaan pengguna sesuai EU/UK GDPR, CCPA/CPRA, atau PDPA Singapura.'
              }
            ]
          },
          {
            id: 'contact',
            heading: '8. Pengelola & Kontak Pelindungan Data',
            body: 'ASTERLYTH berada di bawah naungan Asterax Studio (https://asterax.xyz). Untuk permintaan akses, perbaikan, penghapusan data pribadi, atau pertanyaan pelindungan data berdasarkan UU PDP, GDPR, CCPA, maupun PDPA, silakan hubungi kami melalui email support@asterax.xyz.'
          }
        ]
      },
      terms: {
        title: 'Ketentuan Layanan',
        summaryTitle: 'Ringkasan singkat',
        summaryItems: [
          { label: 'Email terverifikasi', detail: 'Email terverifikasi dan non-disposable wajib sebelum API key diterbitkan.' },
          { label: 'Anti-penyalahgunaan', detail: 'Pendaftaran massal dan penyalahgunaan rate-limit atau kuota email dilarang.' },
          { label: 'Peran prosesor', detail: 'ASTERLYTH mengikuti aturan retensi dan penyamaran IP proyek Anda.' },
          { label: 'Hukum Indonesia', detail: 'Tunduk pada hukum Republik Indonesia tanpa mengurangi hak wajib pengguna.' }
        ],
        intro:
          'Dengan menggunakan ASTERLYTH (dikelola oleh Asterax Studio, https://asterax.xyz), API, SDK, atau Dasbor Pengembang, Anda menyetujui ketentuan di bawah ini.',
        sections: [
          {
            id: 'allowed-use',
            heading: '1. Penggunaan yang diizinkan',
            body: 'Anda dapat menggunakan ASTERLYTH semata-mata untuk kebutuhan keamanan defensif dan pencegahan penyalahgunaan:',
            bullets: [
              {
                label: 'Properti yang sah',
                text: 'Gunakan ASTERLYTH untuk menahan bot, mencegah penyalahgunaan, dan mendeteksi akun ganda di situs atau aplikasi yang Anda miliki atau berhak Anda lindungi secara sah.'
              }
            ]
          },
          {
            id: 'credentials',
            heading: '2. Keamanan akun dan API key',
            body: 'Alamat email pengembang yang terverifikasi dan bukan email sekali pakai wajib dimiliki sebelum API key produksi atau proyek dapat diterbitkan. Jaga kerahasiaan akun pengembang, API key, dan webhook secret Anda. Jika API key bocor, segera ganti lewat fitur rotasi di dasbor.'
          },
          {
            id: 'prohibited-use',
            heading: '3. Larangan penggunaan',
            body: 'Aktivitas berikut dilarang keras pada layanan ASTERLYTH:',
            bullets: [
              {
                label: 'Pelacakan atau pengawasan ilegal',
                text: 'Jangan gunakan ASTERLYTH untuk pelacakan iklan, pengawasan tanpa dasar hukum, atau tindakan yang melanggar hukum Indonesia (termasuk UU ITE dan UU PDP) maupun aturan privasi dan keamanan siber internasional.'
              },
              {
                label: 'Penyalahgunaan kuota & rate-limit',
                text: 'Pendaftaran massal (signup flooding), pembuatan akun otomatis, serta penyalahgunaan batas laju (rate-limit) atau kuota email dilarang keras. Jangan mencoba membebani atau mengganggu layanan.'
              }
            ]
          },
          {
            id: 'operator-responsibility',
            heading: '4. Kewajiban pemilik situs, persetujuan & API penghapusan',
            body: 'Pemilik situs (pengendali data) dan ASTERLYTH memiliki pembagian tanggung jawab yang jelas:',
            bullets: [
              {
                label: 'Peran prosesor',
                text: 'ASTERLYTH bertindak murni sebagai prosesor data yang mengikuti pengaturan retensi log dan penyamaran IP proyek Anda.'
              },
              {
                label: 'Pemberitahuan & persetujuan',
                text: 'Cantumkan pemberitahuan verifikasi keamanan di kebijakan privasi Anda dan gunakan data-mode="interactive" bila persetujuan awal diperlukan.'
              },
              {
                label: 'Penghapusan data',
                text: 'Penuhi permintaan penghapusan pengguna sesuai UU PDP, GDPR, CCPA, atau hukum setempat lewat dasbor atau DELETE /api/v1/users/:userId (asterlyth.deleteUser).'
              }
            ]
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
      btnReady: 'Verifikasi Perangkat',
      btnSubmitting: 'Memverifikasi...',
      errInvalidSession: 'Sesi verifikasi tidak valid atau sudah kedaluwarsa.',
      errRejected: 'Verifikasi ditolak.',
      errNetwork: 'Gangguan jaringan saat memverifikasi.',
      riskScore: 'Skor Risiko',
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
        resolvedSuccess: 'Flag penyalahgunaan diperbarui.',
        markFalsePositive: 'Tandai False Positive & Whitelist',
        whitelistSuccess: 'Ditandai false positive dan ditambahkan ke allowlist.'
      },
      allowlist: {
        tab: 'Allowlist / False Positives',
        title: 'Allowlist / False Positives',
        subtitle: 'Lewati blokir email sekali pakai dan batas kecepatan pendaftaran untuk email, domain, atau IP terverifikasi.',
        typeLabel: 'Tipe entri',
        typeDomain: 'Domain',
        typeEmail: 'Email',
        typeIp: 'IP',
        placeholderEmail: 'founder@perusahaan.com',
        placeholderIp: '203.0.113.10',
        placeholderDomain: 'perusahaan.com',
        ttlPlaceholder: 'TTL (jam, opsional)',
        reasonPlaceholder: 'Catatan alasan (opsional)',
        addBtn: 'Tambah Override',
        loading: 'Memuat allowlist…',
        empty: 'Belum ada override allowlist aktif.',
        colType: 'Tipe',
        colValue: 'Nilai',
        colReason: 'Alasan',
        colExpires: 'Kedaluwarsa',
        colActions: 'Aksi',
        never: 'Tidak pernah',
        removeBtn: 'Hapus',
        addedSuccess: 'Override allowlist ditambahkan.',
        removedSuccess: 'Override allowlist dihapus.'
      },
      gate: {
        title: 'Konsol Operasi',
        subtitle: 'Akses Administrator Terbatas',
        body: 'Masuk ke dasbor Anda seperti biasa. Buka konsol operasi hanya saat Anda memilihnya dari dasbor.',
        backBtn: 'Kembali ke dasbor',
        lightTheme: 'Ganti ke tema terang',
        darkTheme: 'Ganti ke tema gelap'
      },
      portal: {
        title: 'Konsol Operasi',
        subtitle: 'Akun Developer & Moderasi Penyalahgunaan',
        refresh: 'Muat ulang',
        dashboard: 'Dasbor',
        signOut: 'Keluar',
        tabAccounts: 'Akun',
        tabAbuse: 'Antrean Abuse',
        tabAllowlist: 'Daftar Izin',
        tabAudit: 'Log Audit',
        statDevelopers: 'Developer',
        statActive: 'Aktif',
        statSuspended: 'Ditangguhkan',
        statDeleting: 'Dihapus',
        statProjects: 'Proyek',
        statChecks: 'Verifikasi'
      },
      accounts: {
        searchPlaceholder: 'Cari nama, email, atau ID akun...',
        loading: 'Memuat akun...',
        empty: 'Tidak ada akun developer yang cocok dengan filter.',
        statusAll: 'semua',
        statusActive: 'aktif',
        statusSuspended: 'ditangguhkan',
        statusDeleting: 'dihapus',
        badgeSuspended: 'Ditangguhkan',
        badgeActive: 'Aktif',
        badgeAdminDelete: 'Hapus Admin',
        badgeDeleting: 'Menghapus',
        reasonPrefix: 'Alasan:',
        projUnit: 'proyek',
        checksUnit: 'cek'
      },
      inspector: {
        emptyPrompt: 'Pilih akun developer untuk memeriksa proyek atau mengelola penangguhan.',
        loading: 'Memuat detail akun...',
        joined: 'Bergabung',
        suspended: 'Ditangguhkan',
        active: 'Aktif',
        accountSuspended: 'Akun Ditangguhkan',
        since: 'Sejak',
        reasonPrefix: 'Alasan:',
        restoreNoteLabel: 'Catatan Pemulihan (opsional, dicatat di log audit)',
        restoreNotePlaceholder: 'mis. Tinjauan kepatuhan selesai',
        restoring: 'Memulihkan...',
        restoreBtn: 'Pulihkan Akses Akun',
        suspendReasonLabel: 'Alasan Penangguhan (sinkron dengan Ketentuan / Privasi & dicatat)',
        suspendNotePlaceholder: 'Catatan bukti / referensi opsional...',
        suspending: 'Menangguhkan...',
        suspendBtn: 'Tangguhkan Akun & Cabut Kunci',
        deletionTitle: 'Penghapusan Akun',
        adminScheduledPrefix: 'Dijadwalkan dihapus permanen oleh admin pada',
        userScheduledPrefix: 'Pengguna menjadwalkan penghapusan pada',
        cancelDeletion: 'Batalkan Penghapusan Terjadwal',
        deleteReasonLabel: 'Alasan Penghapusan (sinkron dengan Ketentuan / Privasi & dicatat)',
        deleteNotePlaceholder: 'Catatan referensi penegakan opsional...',
        silentDeleteLabel: 'Ban / hapus senyap (jangan kirim email ke pengguna)',
        scheduleDeleteBtn: 'Jadwalkan Penghapusan (Tenggang 7 Hari)',
        instantDeleteToggle: 'Hapus Permanen Seketika (Tanpa Masa Tenggang)',
        instantDeleteWarning: 'Langsung menghapus semua proyek, API key, dan log verifikasi.',
        instantConfirmLabel: 'Ketik email pengguna untuk konfirmasi:',
        instantConfirmBtn: 'Hapus Permanen Sekarang',
        cancel: 'Batal',
        projectsHeading: 'Proyek',
        noProjects: 'Belum ada proyek.',
        checksLabel: 'cek',
        pauseKey: 'Jeda',
        resumeKey: 'Aktifkan'
      },
      audit: {
        loading: 'Memuat jejak audit...',
        empty: 'Belum ada tindakan administratif yang tercatat.',
        colTime: 'Waktu',
        colAction: 'Tindakan',
        colTarget: 'Target',
        colReason: 'Alasan'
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
      widgetTitle: 'Verifikasi Keamanan Asterlyth',
      widgetPrompt: 'Klik untuk memverifikasi bahwa Anda manusia',
      widgetChecking: 'Memverifikasi perangkat...',
      widgetVerified: 'Terverifikasi',
      widgetBlocked: 'Verifikasi diblokir atau gagal. Silakan coba lagi.',
      widgetRequired: 'Selesaikan verifikasi keamanan terlebih dahulu.'
    },
    sdkBlindIds: {
      toggleLabel: 'ID Ter-blind Zero-PII (SHA-256 Sisi Klien)',
      toggleDesc: 'Hash userId di browser dengan SHA-256(siteKey + ":" + userId) sebelum dikirim. ID asli pengguna tidak pernah menyentuh server Asterlyth.',
      badge: 'blinded: true'
    },
    teamAndScopes: {
      scopesTitle: 'Cakupan Kunci Utama',
      scopesDesc: 'Atur izin akses API key utama proyek ini. Akses Penuh (*) mengaktifkan semua endpoint; memilih cakupan khusus beralih ke mode hak akses minimal.',
      scopesHint: 'Perubahan langsung berlaku pada API key proyek setelah klik Simpan Cakupan.',
      scopeFull: 'Akses Penuh (*)',
      scopeFullDesc: 'Akses penuh ke semua endpoint API v1 (menggantikan cakupan satuan).',
      scopeLiveVerify: 'live_verify',
      scopeLiveVerifyDesc: 'Buat sesi, validasi token (/siteverify), dan cek IP.',
      scopeAnalytics: 'read_only_analytics',
      scopeAnalyticsDesc: 'Baca log verifikasi via GET /api/v1/verifications.',
      scopeErasure: 'erasure_only',
      scopeErasureDesc: 'Hapus data pengguna via DELETE /api/v1/users/:userId.',
      saveScopes: 'Simpan Cakupan',
      saving: 'Menyimpan...',
      scopesSaved: 'Cakupan API key diperbarui',
      scopesError: 'Gagal memperbarui cakupan',
      teamTitle: 'Anggota Tim Proyek',
      teamDesc: 'Beri developer lain akses viewer, developer, atau owner untuk proyek ini.',
      emailPlaceholder: 'rekan@perusahaan.com',
      roleLabel: 'Peran anggota',
      roleViewer: 'Viewer',
      roleDeveloper: 'Developer',
      roleOwner: 'Owner',
      addMember: 'Tambah',
      loading: 'Memuat tim...',
      memberAdded: 'Anggota tim ditambahkan',
      roleUpdated: 'Peran anggota diperbarui',
      memberRemoved: 'Anggota tim dihapus',
      memberError: 'Gagal memperbarui tim'
    },
    policyMode: {
      title: 'Mode Kebijakan',
      description: 'Pilih apakah aturan memblokir/menantang trafik secara aktif atau berjalan dalam mode bayangan (dry-run).',
      enforce: 'Terapkan (Enforce)',
      observe: 'Pantau (Dry-Run)',
      observeHint: 'Semua permintaan tetap diizinkan lewat. Keputusan blokir atau tantangan asli dicatat sebagai event bayangan.'
    },
    replay24h: {
      title: 'Putar Ulang Trafik 24 Jam Terakhir',
      subtitle: 'Uji ambang batas skor kandidat Anda terhadap trafik tersimpan dalam 24 jam terakhir.',
      button: 'Putar Ulang Trafik 24 Jam',
      running: 'Memutar ulang…',
      totalEvaluated: 'Total Dievaluasi',
      newlyBlocked: 'Baru Diblokir',
      newlyChallenged: 'Baru Ditantang',
      newlyAllowed: 'Baru Diizinkan',
      empty: 'Belum ada trafik verifikasi yang tercatat dalam 24 jam terakhir.',
      error: 'Gagal memutar ulang trafik 24 jam.'
    },
    dashboard: {
      powFailed: 'Gagal menyelesaikan pemeriksaan keamanan. Silakan coba lagi.',
      allowlisted: (type, value) => `Ditambahkan ke daftar izin (${type}): ${value}`,
      removedAllowlist: 'Dihapus dari daftar izin',
      eraseTitle: 'Hapus Data Pengguna (GDPR)',
      eraseMessage: (userId) => `Hapus permanen semua catatan verifikasi untuk "${userId}"? Tindakan ini tidak dapat dibatalkan.`,
      eraseConfirm: 'Hapus Catatan',
      erasedToast: (count, userId) => `Menghapus ${count} catatan untuk ${userId}`,
      purgedToast: (count) => `Membersihkan ${count} catatan kedaluwarsa`,
      forgotSentFallback: 'Jika akun untuk email tersebut ada, tautan reset telah dikirim.',
      passwordUpdated: 'Kata sandi diperbarui',
      invalidCredentials: 'Email atau kata sandi tidak valid',
      resendFailed: 'Tidak dapat mengirim ulang email verifikasi.',
      adminPrompt: 'Masukkan secret administrator:',
      adminOpenFailed: 'Tidak dapat membuka konsol operasi.',
      profileUpdated: 'Profil diperbarui',
      deletionScheduled: 'Akun dijadwalkan untuk dihapus dalam 7 hari. Anda dapat membatalkannya kapan saja dari Pengaturan Akun.',
      deletionCancelled: 'Penghapusan akun terjadwal telah dibatalkan.',
      secretsCreateTitle: 'Simpan Secret Anda Sekarang',
      secretsCreateSubtitle: 'Secret ini hanya ditampilkan sekali. Simpan dengan aman sebelum menutup dialog ini.',
      projectCreated: 'Proyek situs dibuat',
      projectUpdated: 'Proyek diperbarui',
      deleteProjectTitle: 'Hapus Proyek Situs',
      deleteProjectMessage: (name) => `Hapus permanen "${name}", kunci API, daftar izin, dan semua log verifikasi? Tindakan ini tidak dapat dibatalkan.`,
      deleteProjectConfirm: 'Hapus Proyek',
      deletedProject: (name) => `${name} dihapus`,
      policySaved: 'Aturan proteksi disimpan',
      webhookSaved: 'URL Webhook disimpan',
      webhookDelivered: (status) => `Webhook terkirim (HTTP ${status})`,
      webhookFailed: 'Uji webhook gagal',
      rotateKeyTitle: 'Putar API Key',
      rotateKeyMessage: 'Integrasi backend yang ada akan segera membutuhkan API key baru. Lanjutkan?',
      rotateKeyConfirm: 'Putar Kunci',
      newApiKeyTitle: 'Simpan API Key Baru Anda',
      newApiKeySubtitle: 'API key sebelumnya telah dinonaktifkan. Kunci baru ini hanya ditampilkan sekali.',
      apiKeyRotated: 'API Key diputar',
      rotateWebhookTitle: 'Putar Secret Webhook',
      rotateWebhookMessage: 'Verifikasi tanda tangan webhook yang ada akan segera membutuhkan secret baru. Lanjutkan?',
      rotateWebhookConfirm: 'Putar Secret',
      newWebhookTitle: 'Simpan Secret Webhook Baru Anda',
      newWebhookSubtitle: 'Secret webhook sebelumnya telah dinonaktifkan. Secret baru ini hanya ditampilkan sekali.',
      webhookRotated: 'Secret webhook diputar',
      exportFailed: 'Tidak dapat mengekspor log audit',
      logsExported: 'Log audit diekspor'
    },
    sdkTab: {
      colEvent: 'Event',
      colStatus: 'Status',
      colLatency: 'Latensi',
      colAction: 'Aksi',
      failed: 'Gagal',
      retrying: 'Mengulang...',
      retry: 'Ulangi',
      redelivered: 'Webhook dikirim ulang',
      retryFailed: (reason) => `Gagal mengulang: ${reason}`,
      retryFailedGeneric: 'Gagal mengulang',
      hostedCopied: 'Cuplikan hosted disalin',
      copy: 'Salin',
      scopedKeyCreated: 'API key terbatas dibuat',
      scopedKeyCreateError: 'Gagal membuat kunci',
      scopedKeyRevoked: 'API key dicabut',
      scopedKeyRevokeError: 'Gagal mencabut kunci',
      apiKeyCopied: 'API key disalin',
      fullAccess: 'Akses Penuh (*)',
      revoked: 'Dicabut',
      subTabIntegration: 'Integrasi & Kunci',
      subTabAccess: 'Akses & Tim',
      scopedKeysDesc: 'Buat kunci terpisah yang dapat dicabut dengan hak akses minimal untuk layanan tertentu tanpa membagikan secret key utama proyek.',
      credentialsTitle: 'Kredensial API',
      credentialsDesc: 'Site Key untuk frontend, API Key untuk backend',
      copyEnv: 'Salin .env',
      envCopied: 'Variabel .env disalin',
      siteKeyLabel: 'Site Key (Publik)',
      copySiteKey: 'Salin Site Key',
      siteKeyCopied: 'Site Key disalin',
      apiKeyLabel: 'API Key (Rahasia)',
      hiddenForSecurity: 'Disembunyikan demi keamanan. Putar kunci untuk membuat secret baru.',
      hideApiKey: 'Sembunyikan API Key',
      revealApiKey: 'Tampilkan API Key',
      copyApiKey: 'Salin API Key',
      rotate: 'Putar',
      webhooksOptional: 'Webhook (Opsional)',
      webhookSecretLabel: 'Secret Webhook (HMAC-SHA256)',
      hideWebhookSecret: 'Sembunyikan Secret Webhook',
      revealWebhookSecret: 'Tampilkan Secret Webhook',
      copyWebhookSecret: 'Salin Secret Webhook',
      webhookSecretCopied: 'Secret webhook disalin',
      webhookUrlLabel: 'URL Webhook',
      save: 'Simpan',
      sendingTest: 'Mengirim...',
      sendTestEvent: 'Kirim Event Uji',
      aiPromptLabel: 'Framework target untuk prompt AI',
      step1Title: '1. Widget Formulir Langsung (Tercepat)',
      step1Copied: 'Cuplikan widget formulir disalin',
      step2Title: '2. SDK JS Programatik (SPA / React)',
      step2Copied: 'Cuplikan SDK programatik disalin',
      step3Title: '3. Widget Shadow DOM (Opsional)',
      step3Copied: 'Cuplikan widget disalin',
      step4Title: '4. Backend (Verifikasi Saat Kirim Form)',
      step4Copied: 'Cuplikan backend disalin',
      step5Title: '5. Verifikasi Tanda Tangan Webhook (HMAC-SHA256)',
      step5Copied: 'Cuplikan verifikasi webhook disalin',
      restEndpointsTitle: 'Endpoint REST API',
      curlCopied: 'Cuplikan cURL disalin',
      hostedTitle: 'Redirect Hosted (/verify)'
    },
    zeroSdk: {
      badge: 'Menunggu Event Pertama',
      title: 'Hubungkan aplikasi Anda untuk mulai memverifikasi',
      subtitle: 'Belum ada trafik SDK atau /api/v1/siteverify untuk proyek ini. Kartu ini otomatis hilang setelah event pertama tercatat.',
      refreshBtn: 'Periksa status',
      refreshingBtn: 'Memeriksa...',
      stillWaitingToast: 'Belum ada event verifikasi yang diterima.',
      originsLabel: 'Origin yang Diizinkan',
      originsEmpty: 'Belum dibatasi (mengizinkan semua origin). Tambahkan domain Anda sebelum produksi.',
      originsLocalhost: 'Hanya localhost. Tambahkan domain produksi sebelum rilis.',
      originsReady: (count) => `${count} domain dikonfigurasi.`,
      originsAction: 'Atur',
      snippetLabel: 'SDK & Kredensial',
      snippetDesc: 'Salin Site Key publik atau cuplikan widget siap pakai.',
      copySiteKey: 'Salin Site Key',
      copyEnv: 'Salin .env',
      copied: 'Disalin',
      dismissLabel: 'Tutup',
      openSdk: 'SDK & Kunci',
      firstEventLabel: 'Verifikasi Pertama',
      firstEventDesc: 'Jalankan uji langsung di /verify atau kirim formulir dengan POST /api/v1/siteverify.',
      testVerifyBtn: 'Uji UI Verifikasi'
    },
    auditSignals: {
      roleLabel: 'Peran',
      codeLabel: 'Kode',
      caveatLabel: 'Catatan kondisi wajar / jaringan bersama',
      detailLabel: 'Detail backend',
      fallbackWhat: (label, code) =>
        `Sinyal "${label || code || 'risiko'}" terpicu saat evaluasi verifikasi.`,
      fallbackCaveat: 'Evaluasi bersama sinyal lain; indikator tunggal dapat muncul pada kondisi penggunaan wajar.',
      byCode: {
        device_collision: {
          what: 'Atribut perangkat keras, rendering, atau sidik jari perangkat cocok dengan akun terverifikasi sebelumnya di proyek ini.',
          caveat: 'Perangkat konsumen dengan konfigurasi GPU/CPU/OS identik (mis. laptop populer, ponsel, atau VM) dapat cocok meski penggunanya berbeda.'
        },
        vpn_blocked: {
          what: 'IP klien terdeteksi berasal dari VPN, proxy, node keluar Tor, atau ASN hosting/datacenter.',
          caveat: 'Pengguna sah dengan VPN kantor, relay privasi, atau jaringan kampus/cloud juga dapat memicu sinyal ini.'
        },
        soft_proxy: {
          what: 'Proxy berisiko rendah atau relay privasi konsumen (seperti Cloudflare WARP) terdeteksi.',
          caveat: 'Umum dipakai pengguna yang menjaga privasi atau operator seluler; diberi bobot ringan tanpa blokir langsung.'
        },
        historical_ip: {
          what: 'Permintaan berasal dari subnet IP yang sebelumnya pernah terlihat pada akun lain di proyek ini.',
          caveat: 'Wi-Fi rumah, CGNAT ISP, jaringan kampus, dan gateway NAT kantor wajar berbagi subnet antar pengguna yang tidak terkait.'
        },
        recent_ip: {
          what: 'Permintaan berasal dari subnet IP yang baru-baru ini dipakai oleh verifikasi lain di proyek ini.',
          caveat: 'Beberapa pendaftaran dari rumah, asrama, kantor, atau menara CGNAT yang sama dapat memicu sinyal ini.'
        },
        subnet_velocity_carrier: {
          what: 'Terjadi lonjakan pendaftaran/verifikasi dari subnet operator seluler atau ISP yang sama.',
          caveat: 'Pool CGNAT besar dapat menggabungkan banyak pengguna sah di balik beberapa subnet IPv4 saat jam sibuk.'
        },
        subnet_asn_velocity: {
          what: 'Kecepatan verifikasi pada subnet dan ASN ini melampaui ambang wajar.',
          caveat: 'Jaringan kampus, acara, atau kantor bersama dapat mengalami lonjakan sesaat.'
        },
        geo_velocity: {
          what: 'Akun atau perangkat muncul di wilayah geografis berbeda lebih cepat dari perjalanan normal.',
          caveat: 'Menyalakan/mematikan VPN atau roaming operator seluler dapat menyebabkan lonjakan geolokasi IP.'
        },
        sec_fetch_dest_missing: {
          what: 'User-Agent Chromium modern terdeteksi tanpa metadata Sec-Fetch-* yang diharapkan.',
          caveat: 'Proxy lama, firewall perusahaan, atau ekstensi privasi dapat menghapus header Sec-Fetch.'
        },
        sec_fetch_dest_unusual: {
          what: 'Nilai header Sec-Fetch-Dest tidak sesuai dengan alur navigasi atau fetch browser standar.',
          caveat: 'WebView tertanam atau browser dalam aplikasi (in-app) dapat mengirim metadata fetch yang berbeda.'
        },
        edge_ja4_verified: {
          what: 'Metadata sidik jari TLS/JA4 di edge tersedia dan terverifikasi.',
          caveat: 'Konteks informasi (+0 poin); menandakan telemetri edge tersedia.'
        },
        edge_legacy_tls: {
          what: 'Klien terhubung menggunakan versi TLS lama yang teramati di edge.',
          caveat: 'Sistem operasi lama atau proxy inspeksi TLS perusahaan dapat menurunkan versi TLS.'
        },
        edge_http1_anomaly: {
          what: 'Edge mengamati HTTP/1.1 alih-alih HTTP/2+ dari signature browser modern.',
          caveat: 'Sebagian proxy HTTPS antivirus/perusahaan atau load balancer lama menurunkan koneksi ke HTTP/1.1.'
        },
        edge_proto_mismatch: {
          what: 'Profil protokol TLS/HTTP di edge bertentangan dengan User-Agent browser yang diklaim.',
          caveat: 'Proxy perusahaan yang melakukan inspeksi SSL dapat mengubah sidik jari TLS.'
        },
        edge_ja4h_missing_fetch_metadata: {
          what: 'Inspeksi JA4H di edge mendeteksi hilangnya metadata Sec-Fetch-* pada permintaan HTTP.',
          caveat: 'Proxy privasi atau WebView tertanam dapat menghilangkan header Sec-Fetch.'
        },
        edge_ja4h_anomaly: {
          what: 'Sidik jari header HTTP di edge (JA4H) menyimpang dari pola browser yang diharapkan.',
          caveat: 'Ekstensi browser atau proxy HTTP khusus dapat mengubah urutan header.'
        },
        edge_datacenter_as_org: {
          what: 'Metadata ASN di edge mengidentifikasi koneksi berasal dari penyedia datacenter atau hosting.',
          caveat: 'VPN perusahaan, desktop VDI cloud, dan sebagian relay privasi melewati ASN hosting.'
        },
        engine_spoof_mismatch: {
          what: 'Client Hints, renderer GPU, atau sifat engine rendering bertentangan dengan User-Agent atau OS.',
          caveat: 'Browser privasi atau ekstensi anti-fingerprinting yang menyamarkan UA/GPU dapat memicu sinyal ini.'
        },
        declared_ai_agent: {
          what: 'Browser atau User-Agent secara eksplisit menyatakan sebagai agen otomasi/AI.',
          caveat: 'Dapat terjadi secara sah saat pengguna memakai alat aksesibilitas atau asisten AI resmi.'
        },
        canvas_randomized: {
          what: 'Output Canvas berubah dalam sesi yang sama, menandakan pengacakan sidik jari aktif.',
          caveat: 'Informasi (+0 poin); umum pada Brave, Firefox resistFingerprinting, atau ekstensi privasi.'
        },
        audio_randomized: {
          what: 'Output AudioContext berubah dalam sesi yang sama, menandakan pengacakan sidik jari.',
          caveat: 'Informasi (+0 poin); umum pada browser dengan perlindungan privasi ketat.'
        },
        timezone_offset_mismatch: {
          what: 'Nama zona waktu Intl tidak cocok dengan offset UTC browser.',
          caveat: 'Alat privasi atau pengguna yang bepergian dengan jam sistem diubah manual dapat memicu ini.'
        },
        timezone_ip_mismatch: {
          what: 'Zona waktu browser berbeda jauh dari geolokasi IP.',
          caveat: 'Pengguna VPN, pelancong, atau browser privasi yang terkunci ke UTC sering menunjukkan perbedaan ini.'
        },
        pow_solve_too_fast: {
          what: 'Tantangan Proof-of-Work diselesaikan lebih cepat dari eksekusi browser normal.',
          caveat: 'CPU desktop berperforma tinggi terkadang dapat menyelesaikan tantangan tingkat rendah dengan sangat cepat.'
        },
        pow_core_throttling: {
          what: 'Durasi penyelesaian Proof-of-Work tidak sejalan dengan jumlah inti CPU yang diklaim.',
          caveat: 'Mode hemat baterai, pembatasan tab latar belakang, atau batas CPU VM dapat memengaruhi durasi.'
        },
        render_tuple_replay_burst: {
          what: 'Pasangan (canvas_hash, render_hash) yang identik diulang di beberapa subnet /24 berbeda.',
          caveat: 'Image perangkat perusahaan yang seragam atau VDI dengan IP berganti sesekali dapat berbagi tuple render.'
        },
        browser_integrity_anomaly: {
          what: 'Anomali integritas lingkungan browser atau pengecekan umpan (decoy) terpicu.',
          caveat: 'Pemblokir skrip agresif atau ekstensi pengubah DOM terkadang dapat mengganggu probe integritas.'
        },
        browser_tamper: {
          what: 'Manipulasi runtime atau API browser yang di-hook terdeteksi saat pengumpulan sinyal.',
          caveat: 'Ekstensi privasi/anti-fingerprint yang membungkus API navigator/canvas dapat menyerupai manipulasi.'
        },
        synthetic_interaction: {
          what: 'Pola waktu input atau interaksi cocok dengan eksekusi otomatis atau headless.',
          caveat: 'Pengelola kata sandi, alat isi otomatis (autofill), atau navigasi keyboard aksesibilitas dapat menghasilkan event yang sangat cepat/seragam.'
        },
        screen_touch_mismatch: {
          what: 'Dimensi layar bertentangan dengan klaim mode seluler/desktop dan jumlah titik sentuh.',
          caveat: 'Laptop 2-in-1, monitor eksternal pada tablet, atau zoom browser dapat memengaruhi dimensi yang dilaporkan.'
        },
        mobile_blocked: {
          what: 'Perangkat seluler atau tablet ditolak karena mode Khusus Desktop aktif.',
          caveat: 'Tablet dalam mode desktop atau viewport sempit dapat terklasifikasi sebagai seluler.'
        },
        login_form_bypass: {
          what: 'Form login terdeteksi; penalti alt-ring satu perangkat dilewati.',
          caveat: 'Informasi (+0 poin); mencegah pemblokiran pengguna sah yang masuk dari perangkat bersama.'
        },
        unconfigured_login_form: {
          what: 'Form terlihat seperti form login tanpa action="login" eksplisit; cek alt-ring tetap aktif.',
          caveat: 'Informasi (+0 poin); atur action: "login" di SDK jika ini adalah alur login.'
        },
        whitelisted: {
          what: 'Permintaan cocok dengan entri daftar izin proyek dan melewati penalti risiko.',
          caveat: 'Informasi (+0 poin); dikelola di tab Daftar Izin proyek.'
        }
      }
    }
};
