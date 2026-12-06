export default {
    common: {
      loading: 'Memuat Asterlyth...'
    },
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
                text: 'Pencarian intelijen IP eksternal nonaktif secara bawaan dan dapat diaktifkan per situs; jika aktif, IP lengkap dapat dikirim ke penyedia yang dikonfigurasi seperti ProxyCheck.'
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
    },
    sdkBlindIds: {
      toggleLabel: 'ID Ter-blind Zero-PII (SHA-256 Sisi Klien)',
      toggleDesc: 'Hash userId di browser dengan SHA-256(siteKey + ":" + userId) sebelum dikirim. ID asli pengguna tidak pernah menyentuh server Asterlyth.',
      badge: 'blinded: true'
    },
    teamAndScopes: {
      scopesTitle: 'Cakupan API Key',
      scopesDesc: 'Batasi izin API key ini. Akses Penuh (*) mengizinkan semua endpoint.',
      scopeFull: 'Akses Penuh (*)',
      scopeFullDesc: 'Akses penuh ke semua endpoint API v1.',
      scopeLiveVerify: 'live_verify',
      scopeLiveVerifyDesc: 'Buat sesi, verifikasi token, dan cek IP.',
      scopeAnalytics: 'read_only_analytics',
      scopeAnalyticsDesc: 'Baca log verifikasi via GET /verifications.',
      scopeErasure: 'erasure_only',
      scopeErasureDesc: 'Hapus data pengguna via DELETE /users/:userId.',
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
    shadowLogs: {
      badge: 'Bayangan',
      wouldBlock: 'Akan Diblokir',
      wouldChallenge: 'Akan Ditantang'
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
    }
};
