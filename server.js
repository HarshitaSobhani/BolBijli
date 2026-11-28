// Bol Bijli mock backend. No dependencies, no secret keys.
const http = require('http');
const fs = require('fs');
const path = require('path');

const ACCOUNTS = JSON.parse(fs.readFileSync(path.join(__dirname, 'accounts.json'), 'utf8'));
const PAID = {};      // id -> receipt
const REMINDERS = {}; // id -> true

const DEV = { '०':0,'१':1,'२':2,'३':3,'४':4,'५':5,'६':6,'७':7,'८':8,'९':9 };
const WORDS = { zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,
  'शून्य':0,'एक':1,'दो':2,'तीन':3,'चार':4,'पांच':5,'पाँच':5,'छह':6,'छः':6,'सात':7,'आठ':8,'नौ':9,
  'शून्य ':0,'दोन':2,'पाच':5,'सहा':6,'नऊ':9 };

function digits(text) {
  let out = '';
  for (const tok of text.toLowerCase().split(/[\s,.-]+/)) {
    if (WORDS[tok] !== undefined) { out += WORDS[tok]; continue; }
    for (const ch of tok) {
      if (DEV[ch] !== undefined) out += DEV[ch];
      else if (/[0-9]/.test(ch)) out += ch;
    }
  }
  return out;
}

function lev(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
    d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
  return d[m][n];
}
const norm = s => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

function lookup(text) {
  const num = digits(text);
  if (num.length >= 4) {
    const hit = ACCOUNTS.find(a => a.consumerNo.endsWith(num.slice(-4)));
    if (hit) return { match: pub(hit), score: 1, by: 'number' };
  }
  const toks = norm(text).split(' ').filter(Boolean);
  let best = null;
  for (const a of ACCOUNTS) {
    let score = 0;
    for (const alias of a.aliases) {
      for (const t of toks) {
        const sim = 1 - lev(t, alias) / Math.max(t.length, alias.length);
        if (sim > score) score = sim;
      }
    }
    if (!best || score > best.score) best = { a, score };
  }
  if (best && best.score >= 0.7) return { match: pub(best.a), score: +best.score.toFixed(2), by: 'name' };
  return { match: null, score: best ? +best.score.toFixed(2) : 0 };
}
const pub = a => ({ id: a.id, name: a.name, village: a.village, amount: a.amount, due: a.due, paid: !!PAID[a.id] });

function body(req) {
  return new Promise(r => { let s = ''; req.on('data', c => s += c); req.on('end', () => { try { r(JSON.parse(s || '{}')); } catch { r({}); } }); });
}
function send(res, code, obj) { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); }

const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css' };
http.createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/api/lookup') {
    const { text = '' } = await body(req); return send(res, 200, lookup(text));
  }
  if (req.method === 'POST' && req.url === '/api/pay') {
    const { id, method, pin } = await body(req);
    const a = ACCOUNTS.find(x => x.id === id);
    if (!a) return send(res, 404, { ok: false, error: 'no_account' });
    if (method === 'pin') {
      const p = digits(String(pin || ''));
      if (p !== a.pin) return send(res, 200, { ok: false, error: 'bad_pin' });
    } else if (method !== 'upi') return send(res, 400, { ok: false, error: 'bad_method' });
    const receipt = { receiptNo: 'BB' + Date.now().toString().slice(-8), amount: a.amount, method, name: a.name };
    PAID[a.id] = receipt;
    return send(res, 200, { ok: true, receipt, family: method === 'upi' ? a.familyPhoneMasked : undefined });
  }
  if (req.method === 'POST' && req.url === '/api/reminder') {
    const { id } = await body(req); REMINDERS[id] = true; return send(res, 200, { ok: true });
  }
  if (req.method === 'POST' && req.url === '/api/reset') { for (const k in PAID) delete PAID[k]; return send(res, 200, { ok: true }); }
  if (req.method === 'GET' && req.url === '/healthz') return send(res, 200, { ok: true });
  let p = req.url.split('?')[0]; if (p === '/') p = '/index.html';
  const f = path.join(__dirname, 'public', path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
  if (!f.startsWith(path.join(__dirname, 'public'))) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, data) => {
    if (e) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(data);
  });
}).listen(process.env.PORT || 3000, () => console.log('Bol Bijli on :' + (process.env.PORT || 3000)));
