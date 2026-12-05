const express = require('express');
const { AsterlythClient } = require('../../sdk/node');

const app = express();
app.use(express.urlencoded({ extended: false, limit: '16kb' }));

const client = new AsterlythClient({
  apiKey: process.env.ASTERLYTH_API_KEY,
  baseUrl: process.env.ASTERLYTH_BASE_URL || 'http://localhost:3000'
});

app.get('/', (_req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ASTERLYTH Express example</title>
<script src="${escapeHtml(process.env.ASTERLYTH_BASE_URL || 'http://localhost:3000')}/sdk/asterlyth.js" defer></script>
<h1>Create account</h1>
<form action="/signup" method="post">
  <label>Email <input type="email" name="email" required></label>
  <div class="asterlyth-widget" data-sitekey="${escapeHtml(process.env.ASTERLYTH_SITE_KEY || 'asterlyth_pk_your_site_key')}" data-baseurl="${escapeHtml(process.env.ASTERLYTH_BASE_URL || 'http://localhost:3000')}" data-mode="managed"></div>
  <button>Create account</button>
</form></html>`);
});

app.post('/signup', async (req, res, next) => {
  try {
    if (!req.body['asterlyth-token']) return res.status(400).send('Complete verification first.');
    const result = await client.siteVerify({ token: req.body['asterlyth-token'] });
    if (!result.passed) return res.status(403).send('Verification was not passed.');
    // Create the account here only after server-side verification succeeds.
    return res.status(201).send('Verification passed. Account creation can continue.');
  } catch (error) {
    return next(error);
  }
});

app.use((error, _req, res, _next) => {
  console.error('ASTERLYTH request failed:', error.message);
  res.status(502).send('Verification service is unavailable. Please try again.');
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => console.log(`Example app listening on http://localhost:${port}`));

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}
