import React, { useState } from 'react';
import { BookOpen, Check, Copy, ShieldAlert, Terminal } from 'lucide-react';

const COPY = {
  en: {
    badge: '5-Minute Quickstart',
    title: 'Integrate Asterlyth in 3 steps',
    subtitle: 'Everything below maps directly to the live gateway and /api/v1/siteverify endpoints.',
    step1Title: '1. Configure Project & Allowed Origins',
    step1Body: 'Create a project to get a public Site Key (asterlyth_pk_...) and a secret API Key (asterlyth_live_..., scope live_verify). Add your site hostname(s) to allowedOrigins in Protection Rules or Project Settings.',
    step2Title: '2. Drop the SDK Widget into Your Form',
    step2Body: 'Load /sdk/asterlyth.js and mount .asterlyth-widget. It injects a single-use vtk_... token into input[name="asterlyth-token"] (or call window.AsterlythVerify.verify()).',
    step3Title: '3. Redeem the Token on Your Server',
    step3Body: 'Send the submitted token to POST /api/v1/siteverify with your secret API Key. Treat passed === true as allowed, status === "review" as secondary check (2FA/OTP), and status === "blocked" as rejected.',
    pitfallsTitle: 'Common Setup Checks',
    pitfall1: '403 ORIGIN_NOT_ALLOWED: Add your frontend host (e.g. app.example.com) to allowedOrigins.',
    pitfall2: 'WEBCRYPTO_UNAVAILABLE: Browser Web Crypto requires HTTPS or localhost.',
    copy: 'Copy',
    copied: 'Copied'
  },
  id: {
    badge: 'Panduan Cepat 5 Menit',
    title: 'Integrasikan Asterlyth dalam 3 langkah',
    subtitle: 'Semua contoh di bawah sesuai dengan endpoint gateway dan /api/v1/siteverify yang aktif.',
    step1Title: '1. Atur Proyek & Origin yang Diizinkan',
    step1Body: 'Buat proyek untuk mendapatkan Site Key publik (asterlyth_pk_...) dan API Key rahasia (asterlyth_live_..., cakupan live_verify). Tambahkan hostname situs Anda ke allowedOrigins di Aturan Proteksi atau Pengaturan Proyek.',
    step2Title: '2. Pasang Widget SDK di Formulir Anda',
    step2Body: 'Muat /sdk/asterlyth.js dan pasang .asterlyth-widget. Widget akan mengisi token sekali pakai vtk_... ke input[name="asterlyth-token"] (atau panggil window.AsterlythVerify.verify()).',
    step3Title: '3. Validasi Token di Server Anda',
    step3Body: 'Kirim token ke POST /api/v1/siteverify dengan API Key rahasia. Izinkan jika passed === true, minta cek tambahan (OTP/2FA) jika status === "review", dan tolak jika status === "blocked".',
    pitfallsTitle: 'Hal Umum yang Perlu Diperiksa',
    pitfall1: '403 ORIGIN_NOT_ALLOWED: Tambahkan host frontend Anda (mis. app.example.com) ke allowedOrigins.',
    pitfall2: 'WEBCRYPTO_UNAVAILABLE: Web Crypto browser memerlukan HTTPS atau localhost.',
    copy: 'Salin',
    copied: 'Tersalin'
  }
};

function SnippetBox({ title, code, copyLabel, copiedLabel }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(code).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }).catch(() => {});
    }
  };
  return (
    <div className="rounded-lg border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#faf7f2] dark:bg-[#141210] overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#1c1814]/10 dark:border-[#f3ede2]/10 text-[11px] font-mono text-[#635b50] dark:text-[#948b7e]">
        <span className="inline-flex items-center gap-1.5">
          <Terminal className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
          {title}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded hover:bg-[#1c1814]/8 dark:hover:bg-[#f3ede2]/8 text-[#1c1814] dark:text-[#f3ede2] cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-[#156946] dark:text-[#4cc38a]" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? copiedLabel : copyLabel}</span>
        </button>
      </div>
      <pre className="p-3 text-[11px] leading-relaxed font-mono text-[#1c1814] dark:text-[#f3ede2] overflow-x-auto">{code}</pre>
    </div>
  );
}

export function CommonSetupChecks({ lang = 'en', className = '' }) {
  const c = COPY[lang === 'id' ? 'id' : 'en'];
  return (
    <div className={`rounded-lg border border-[#b45309]/25 dark:border-[#e0a458]/25 bg-[#b45309]/6 dark:bg-[#e0a458]/8 p-4 space-y-1.5 text-xs text-[#574f45] dark:text-[#b8afa2] ${className}`}>
      <div className="font-semibold text-[#1c1814] dark:text-[#f3ede2] inline-flex items-center gap-1.5">
        <ShieldAlert className="w-3.5 h-3.5 text-[#b45309] dark:text-[#e0a458]" strokeWidth={1.75} aria-hidden="true" />
        {c.pitfallsTitle}
      </div>
      <ul className="list-disc pl-4 space-y-1">
        <li>{c.pitfall1}</li>
        <li>{c.pitfall2}</li>
      </ul>
    </div>
  );
}

export function QuickstartGuide({ lang = 'en', origin = '', siteKey = '' }) {
  const c = COPY[lang === 'id' ? 'id' : 'en'];
  const baseUrl = origin || 'https://your-asterlyth-host';
  const resolvedSiteKey = siteKey || 'asterlyth_pk_your_site_key';

  const htmlSnippet = `<script src="${baseUrl}/sdk/asterlyth.js" defer></script>

<form action="/api/signup" method="POST">
  <input type="email" name="email" required />
  <div
    class="asterlyth-widget"
    data-sitekey="${resolvedSiteKey}"
    data-baseurl="${baseUrl}"
    data-mode="managed"
    data-theme="auto"
    data-lang="${lang === 'id' ? 'id' : 'auto'}">
  </div>
  <button type="submit">Submit</button>
</form>`;

  const serverSnippet = `const token = req.body['asterlyth-token'] || req.body.asterlyth_token || req.body.asterlythToken;
const verifyRes = await fetch('${baseUrl}/api/v1/siteverify', {
  method: 'POST',
  headers: {
    Authorization: \`Bearer \${process.env.ASTERLYTH_API_KEY}\`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({ token }),
  signal: AbortSignal.timeout(1500)
});
const verdict = await verifyRes.json();
// verdict.status: 'passed' | 'review' | 'blocked' (verdict.passed === true only for 'passed')`;

  return (
    <section className="max-w-4xl mx-auto rounded-[14px] border border-[#1c1814]/12 dark:border-[#f3ede2]/12 bg-[#fffdf9] dark:bg-[#1c1916] p-6 sm:p-7 space-y-6">
      <div className="space-y-1.5">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#156946] dark:text-[#4cc38a]">
          <BookOpen className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          {c.badge}
        </span>
        <h2 className="font-sans font-semibold text-xl text-[#1c1814] dark:text-[#f3ede2]">{c.title}</h2>
        <p className="text-xs text-[#574f45] dark:text-[#b8afa2] leading-relaxed">{c.subtitle}</p>
      </div>

      <div className="space-y-5">
        <div className="space-y-1.5">
          <h3 className="text-sm font-semibold text-[#1c1814] dark:text-[#f3ede2]">{c.step1Title}</h3>
          <p className="text-xs text-[#574f45] dark:text-[#b8afa2] leading-relaxed">{c.step1Body}</p>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold text-[#1c1814] dark:text-[#f3ede2]">{c.step2Title}</h3>
          <p className="text-xs text-[#574f45] dark:text-[#b8afa2] leading-relaxed">{c.step2Body}</p>
          <SnippetBox title="HTML" code={htmlSnippet} copyLabel={c.copy} copiedLabel={c.copied} />
        </div>

        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold text-[#1c1814] dark:text-[#f3ede2]">{c.step3Title}</h3>
          <p className="text-xs text-[#574f45] dark:text-[#b8afa2] leading-relaxed">{c.step3Body}</p>
          <SnippetBox title="Node.js / Express" code={serverSnippet} copyLabel={c.copy} copiedLabel={c.copied} />
        </div>
      </div>

      <CommonSetupChecks lang={lang} />
    </section>
  );
}
