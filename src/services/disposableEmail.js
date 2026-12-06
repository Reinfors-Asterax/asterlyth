const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'guerrillamail.com', 'guerrillamail.org', 'guerrillamail.net',
  'guerrillamailblock.com', 'sharklasers.com', 'grr.la', 'pokemail.net',
  'tempmail.com', 'temp-mail.org', 'temp-mail.io', 'tmpmail.org', 'tmpmail.net',
  '10minutemail.com', '10minutemail.net', 'yopmail.com', 'yopmail.fr',
  'throwawaymail.com', 'trashmail.com', 'trashmail.net', 'trashmail.org',
  'getnada.com', 'dispostable.com', 'maildrop.cc', 'mintemail.com',
  'fakeinbox.com', 'mohmal.com', 'emailondeck.com', 'burnermail.io',
  'mailnesia.com', 'spamgourmet.com', 'tempr.email', 'discard.email',
  'mailcatch.com', 'mytemp.email', 'harakirimail.com', '33mail.com',
  'anonaddy.me', 'spam4.me', 'trbvm.com', 'tempail.com', 'moakt.com',
  'emailfake.com', 'crazymailing.com', 'getairmail.com', 'inboxbear.com',
  'dropmail.me', 'generator.email', 'luxusmail.org', 'wegwerfmail.de',
  'soodonims.com', 'spambog.com', 'spambox.us', 'binkmail.com',
  'bobmail.info', 'chammy.info', 'devnullmail.com', 'dodgit.com',
  'e4ward.com', 'filzmail.com', 'gishpuppy.com', 'haltospam.com',
  'incognitomail.org', 'jetable.org', 'kasmail.com', 'kurzepost.de',
  'lhsdv.com', 'lookugly.com', 'lortemail.dk', 'mailexpire.com',
  'mailforspam.com', 'mailin8r.com', 'mailinator2.com', 'mailmetrash.com',
  'mailmoat.com', 'mailnull.com', 'mailshell.com', 'mailsiphon.com',
  'mailzilla.com', 'mbx.cc', 'mega.zik.dj', 'meltmail.com',
  'mierdamail.com', 'mt2009.com', 'mx0.wwwnew.eu', 'nervmich.net',
  'netmails.net', 'netzidiot.de', 'no-spam.ws', 'nobulk.com',
  'noclickemail.com', 'nogmailspam.info', 'nomail.xl.cx', 'nomail2me.com',
  'nospam.ze.tc', 'nospam4.us', 'nospamfor.us', 'nowmymail.com',
  'objectmail.com', 'obobbo.com', 'onewaymail.com', 'ordinaryamerican.net',
  'owlpic.com', 'pjjkp.com', 'proxymail.eu', 'rcpt.at',
  'recode.me', 'recursor.net', 'regbypass.com', 'safe-mail.net',
  'safetymail.info', 'sandelf.de', 'saynotospams.com', 'selfdestructingmail.com',
  'sendspamhere.com', 'shiftmail.com', 'skeefmail.com', 'slopsbox.com',
  'smellfear.com', 'snakemail.com', 'sneakemail.com', 'sofimail.com',
  'sogetthis.com', 'spam.la', 'spamavert.com', 'spamcannon.net',
  'spamcon.org', 'spamcorptastic.com', 'spamcowboy.com', 'spamday.com',
  'spamex.com', 'spamfree24.org', 'spamhole.com', 'spamify.com',
  'spaml.de', 'spammotel.com', 'spamobox.com', 'spamoff.de',
  'spamspot.com', 'spamthis.co.uk', 'supergreatmail.com', 'supermailer.jp',
  'suremail.info', 'teewars.org', 'teleworm.us', 'tempalias.com',
  'tempe-mail.com', 'tempemail.biz', 'tempemail.com', 'tempemail.net',
  'tempinbox.co.uk', 'tempinbox.com', 'tempmail.eu', 'tempmail.it',
  'tempmail2.com', 'tempmaildemo.com', 'tempmailer.com', 'tempomail.fr',
  'temporarioemail.com.br', 'temporaryemail.net', 'temporaryinbox.com',
  'thanksnospam.info', 'thankyou2010.com', 'thisisnotmyrealemail.com',
  'tradermail.info', 'trash-amil.com', 'trash-mail.at', 'trash-mail.com',
  'trash2009.com', 'trashemail.de', 'trashymail.com', 'turual.com',
  'twinmail.de', 'tyldd.com', 'uggsrock.com', 'upliftnow.com',
  'uplipht.com', 'venompen.com', 'veryrealemail.com', 'viditag.com',
  'viewcastmedia.com', 'webm4il.info', 'wh4f.org', 'whyspam.me',
  'willselfdestruct.com', 'wuzup.net', 'wuzupmail.net', 'yuurok.com',
  'zehnminutenmail.de', 'zippymail.info', 'zoemail.org'
]);

function isDisposableEmail(email) {
  const clean = String(email || '').trim().toLowerCase();
  const atIdx = clean.lastIndexOf('@');
  if (atIdx === -1) return false;
  const domain = clean.slice(atIdx + 1);
  if (!domain) return false;

  const parts = domain.split('.');
  for (let i = 0; i < parts.length - 1; i++) {
    const candidate = parts.slice(i).join('.');
    if (DISPOSABLE_DOMAINS.has(candidate)) return true;
  }
  return false;
}

async function isEmailBlockedAsDisposable(email, db, { inviteToken = null } = {}) {
  if (!isDisposableEmail(email)) return false;
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (inviteToken && typeof db?.findValidProjectInvite === 'function') {
    const invite = await db.findValidProjectInvite(inviteToken);
    if (invite && String(invite.email || '').toLowerCase() === cleanEmail) {
      return false;
    }
  }
  if (typeof db?.isPlatformAllowlisted === 'function') {
    const hit = await db.isPlatformAllowlisted({ email: cleanEmail });
    if (hit) return false;
  }
  return true;
}

module.exports = {
  DISPOSABLE_DOMAINS,
  isDisposableEmail,
  isEmailBlockedAsDisposable
};
