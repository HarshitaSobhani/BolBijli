// Bol Bijli client: voice state machine. Web Speech API for STT/TTS.
const $ = s => document.querySelector(s);
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const DEBUG = new URLSearchParams(location.search).has('debug') || !SR;
if (DEBUG) $('#dbg').style.display = 'block';

let lang = 'hi', st = 'IDLE', acct = null, method = null, fails = 0, silence = 0, active = false, simple = false, rec = null, speaking = false;
const TTS = { hi: 'hi-IN', bho: 'hi-IN', mr: 'mr-IN' };

const T = {
  hi: {
    greet: 'नमस्ते। मैं बोल बिजली हूँ। अपना नाम या बिल नंबर के आख़िरी चार अंक बताइए।',
    notfound: 'खाता नहीं मिला। कृपया नाम या आख़िरी चार अंक दोबारा बोलिए।',
    confirmAcct: (a) => `${a.name}, गाँव ${a.village}। सही है?`,
    bill: (a) => `आपका बिल ${a.amount} रुपये है। आख़िरी तारीख़ ${a.due}। भरना है?`,
    already: 'आपका बिल पहले ही भरा जा चुका है। धन्यवाद।',
    method: 'परिवार के मोबाइल पर यूपीआई भेजूँ, या अपना गुप्त पिन बोलेंगे?',
    pin: 'अपना चार अंकों का गुप्त पिन बोलिए। आस-पास कोई न सुने।',
    badpin: 'पिन सही नहीं है। दोबारा बोलिए।',
    upiSent: (f) => `${f} पर यूपीआई अनुरोध भेज दिया। मंज़ूरी के बाद बिल जमा होगा।`,
    paid: (r) => `${r.amount} रुपये जमा हो गए। रसीद संख्या ${r.receiptNo.split('').join(' ')}।`,
    remind: 'अगले महीने याद दिलाऊँ?',
    remindYes: 'ठीक है। याद दिलाऊँगी। धन्यवाद।',
    bye: 'धन्यवाद। फिर मिलेंगे।',
    noisy: 'आवाज़ साफ़ नहीं आई। दोबारा बोलिए।',
    simple: 'मैं धीरे बोलूँगी। सिर्फ़ हाँ या नहीं कहिए।',
    silent: 'कोई आवाज़ नहीं आई। मैं फिर पूछती हूँ।',
    cancel: 'ठीक है, रोक दिया। कोई पैसा नहीं कटा।',
    unclear: 'समझ नहीं आया। हाँ या नहीं कहिए।',
  },
  bho: {
    greet: 'प्रणाम। हम बोल बिजली बानी। आपन नाम भा बिल नंबर के आख़िरी चार अंक बताईं।',
    notfound: 'खाता ना मिलल। नाम भा आख़िरी चार अंक फेर से बोलीं।',
    confirmAcct: (a) => `${a.name}, गाँव ${a.village}। ठीक बा?`,
    bill: (a) => `रउआ के बिल ${a.amount} रुपया बा। आख़िरी तारीख़ ${a.due}। भरीं?`,
    already: 'रउआ के बिल पहिले से भरल बा। धन्यबाद।',
    method: 'परिवार के मोबाइल पर यूपीआई भेजीं, कि आपन गुप्त पिन बोलब?',
    pin: 'आपन चार अंक के गुप्त पिन बोलीं। केहू सुनत ना होखे।',
    badpin: 'पिन ठीक ना बा। फेर बोलीं।',
    upiSent: (f) => `${f} पर यूपीआई भेज देनी। मंज़ूरी के बाद बिल जमा होई।`,
    paid: (r) => `${r.amount} रुपया जमा हो गइल। रसीद संख्या ${r.receiptNo.split('').join(' ')}।`,
    remind: 'अगिला महीना याद दिलाईं?',
    remindYes: 'ठीक बा। याद दिलाइब। धन्यबाद।',
    bye: 'धन्यबाद। फेर भेंट होई।',
    noisy: 'आवाज़ साफ़ ना आइल। फेर बोलीं।',
    simple: 'हम धीरे बोलब। खाली हाँ भा ना कहीं।',
    silent: 'कुछ सुनाई ना देहल। हम फेर पूछतानी।',
    cancel: 'ठीक बा, रोक देनी। पैसा ना कटल।',
    unclear: 'समझ ना आइल। हाँ भा ना कहीं।',
  },
  mr: {
    greet: 'नमस्कार. मी बोल बिजली. तुमचे नाव किंवा बिल क्रमांकाचे शेवटचे चार अंक सांगा.',
    notfound: 'खाते सापडले नाही. कृपया नाव किंवा शेवटचे चार अंक पुन्हा सांगा.',
    confirmAcct: (a) => `${a.name}, गाव ${a.village}. बरोबर आहे का?`,
    bill: (a) => `तुमचे बिल ${a.amount} रुपये आहे. शेवटची तारीख ${a.due}. भरायचे का?`,
    already: 'तुमचे बिल आधीच भरले आहे. धन्यवाद.',
    method: 'कुटुंबाच्या मोबाइलवर यूपीआय पाठवू, की तुमचा गुप्त पिन सांगाल?',
    pin: 'तुमचा चार अंकी गुप्त पिन सांगा. जवळ कोणी ऐकत नाही ना, पाहा.',
    badpin: 'पिन बरोबर नाही. पुन्हा सांगा.',
    upiSent: (f) => `${f} वर यूपीआय विनंती पाठवली. मंजुरीनंतर बिल जमा होईल.`,
    paid: (r) => `${r.amount} रुपये जमा झाले. पावती क्रमांक ${r.receiptNo.split('').join(' ')}.`,
    remind: 'पुढच्या महिन्यात आठवण करून देऊ का?',
    remindYes: 'ठीक आहे. आठवण करून देईन. धन्यवाद.',
    bye: 'धन्यवाद. पुन्हा भेटू.',
    noisy: 'आवाज स्पष्ट आला नाही. पुन्हा सांगा.',
    simple: 'मी हळू बोलते. फक्त होय किंवा नाही म्हणा.',
    silent: 'काही ऐकू आले नाही. मी पुन्हा विचारते.',
    cancel: 'ठीक आहे, थांबवले. पैसे कापले नाहीत.',
    unclear: 'समजले नाही. होय किंवा नाही म्हणा.',
  },
};

// Intents (Hindi / Bhojpuri / Marathi / English / romanised)
const NO = ['नहीं','नही','नाही','नको','ना ','रुको','रुक','ठहर','थांब','बंद','cancel','nahi','nahin','nako','ruko','stop','no'];
const YES = ['हाँ','हां','हा ','जी','ठीक','सही','होय','हो ','भरो','भरीं','भरीन','भरा','बरोबर','yes','haan','han ','ok','okay','bharo','hoy','sahi','theek','ji '];
const UPI = ['यूपीआय','यूपीआई','upi','परिवार','कुटुंब','family','मोबाइल','mobile','यू पी आई'];
const PIN = ['पिन','pin','गुप्त','गुपित','secret'];
const MR = ['माझे','तुमचे','आहे','भरा','होय','सांगा','बिल भर','काय'];
const BHO = ['हमार','रउआ','बा ','बानी','भरीं','कइसे','का बा','हमके','ना ','बोलीं','बताईं','मोर'];
const has = (t, list) => list.some(w => (' ' + t + ' ').includes(w));
const isNo = t => has(t.toLowerCase(), NO);
const isYes = t => !isNo(t) && has(t.toLowerCase(), YES);

function detect(t) {
  const m = MR.filter(w => t.includes(w)).length, b = BHO.filter(w => t.includes(w)).length;
  if (m >= 2 || (m === 1 && !b && /[ळ]|आहे|तुमचे/.test(t))) return 'mr';
  if (b >= 2) return 'bho';
  return null;
}

function setLang(l) {
  lang = l;
  document.querySelectorAll('.langs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === l)));
}
document.querySelectorAll('.langs button').forEach(b => b.onclick = () => setLang(b.dataset.l));

function log(who, text) { const d = document.createElement('div'); d.textContent = who + ': ' + text; $('#log').prepend(d); }
function stateLabel(s) { $('#state').textContent = s; }

function say(text, next) {
  $('#say').textContent = text; log('Bol Bijli', text);
  stopListen(); speaking = true; stateLabel('🔊 बोल रहा है');
  const done = () => { speaking = false; if (active && next) next(); };
  if (!('speechSynthesis' in window) || DEBUG && !window.__tts) { setTimeout(done, 50); return; }
  const u = new SpeechSynthesisUtterance(text); u.lang = TTS[lang]; u.rate = simple ? 0.75 : 0.92;
  u.onend = done; u.onerror = done; speechSynthesis.cancel(); speechSynthesis.speak(u);
}

let silenceTimer = null;
function listen() {
  if (!active) return;
  stateLabel('👂 सुन रहा है'); $('#mic').classList.add('on');
  clearTimeout(silenceTimer);
  silenceTimer = setTimeout(onSilence, 8000);
  if (DEBUG && !SR) return;
  if (!SR) return;
  rec = new SR(); rec.lang = TTS[lang]; rec.interimResults = false; rec.maxAlternatives = 3;
  rec.onresult = e => {
    const r = e.results[0]; const alt = r[0];
    handle(alt.transcript, alt.confidence);
  };
  rec.onerror = e => { if (e.error === 'no-speech') return; if (e.error === 'not-allowed') { say('माइक की अनुमति दीजिए।'); active = false; return; } onNoise(); };
  rec.onend = () => {};
  try { rec.start(); } catch {}
}
function stopListen() { clearTimeout(silenceTimer); try { rec && rec.abort(); } catch {} $('#mic').classList.remove('on'); }

function onSilence() {
  stopListen(); silence++;
  if (silence >= 2) { say(T[lang].bye, end); return; }
  say(T[lang].silent, () => reask());
}
function onNoise() {
  fails++;
  if (fails >= 2 && !simple) { simple = true; say(T[lang].simple, reask); return; }
  say(T[lang].noisy, reask);
}
function reask() { prompt_(); }

function prompt_() {
  const t = T[lang];
  const m = { ASK_ID: () => say(t.greet, listen), CONFIRM_ACCT: () => say(t.confirmAcct(acct), listen),
    CONFIRM_PAY: () => say(t.bill(acct), listen), METHOD: () => say(t.method, listen),
    PIN: () => say(t.pin, listen), REMIND: () => say(t.remind, listen) };
  (m[st] || (() => listen()))();
}

async function api(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return r.json();
}

async function handle(text, conf) {
  stopListen(); text = (text || '').trim();
  $('#heard').textContent = '“' + text + '”'; log('आप', text + (conf != null ? ` (${Math.round(conf * 100)}%)` : ''));
  if (!text || (conf != null && conf < 0.35)) return onNoise();
  fails = 0; silence = 0;
  const d = detect(text); if (d) setLang(d);
  const t = T[lang];
  if (st !== 'PIN' && isNo(text) && st !== 'ASK_ID' && st !== 'REMIND') { say(t.cancel, end); return; }
  switch (st) {
    case 'ASK_ID': {
      const r = await api('/api/lookup', { text });
      if (!r.match) { say(t.notfound, listen); return; }
      acct = r.match; st = 'CONFIRM_ACCT'; prompt_(); break;
    }
    case 'CONFIRM_ACCT':
      if (isYes(text)) { if (acct.paid) { say(t.already, end); return; } st = 'CONFIRM_PAY'; prompt_(); }
      else { st = 'ASK_ID'; acct = null; say(t.notfound, listen); }
      break;
    case 'CONFIRM_PAY':
      if (isYes(text)) { st = 'METHOD'; prompt_(); } else say(t.unclear, listen);
      break;
    case 'METHOD':
      if (has(text.toLowerCase(), PIN)) { method = 'pin'; st = 'PIN'; prompt_(); }
      else if (has(text.toLowerCase(), UPI) || isYes(text)) { method = 'upi'; await pay(); }
      else say(t.unclear, listen);
      break;
    case 'PIN': {
      const r = await api('/api/pay', { id: acct.id, method: 'pin', pin: text });
      if (!r.ok) { say(t.badpin, listen); return; }
      finish(r); break;
    }
    case 'REMIND':
      if (isYes(text)) { await api('/api/reminder', { id: acct.id }); say(t.remindYes, end); }
      else say(t.bye, end);
      break;
  }
}
async function pay() {
  const r = await api('/api/pay', { id: acct.id, method: 'upi' });
  const t = T[lang];
  say(t.upiSent(r.family), () => finish(r));
}
function finish(r) {
  const t = T[lang];
  $('#sms').style.display = 'block';
  $('#sms').textContent = `📩 SMS: Bol Bijli. Rs ${r.receipt.amount} received for ${r.receipt.name}. Receipt ${r.receipt.receiptNo}.`;
  st = 'REMIND'; say(t.paid(r.receipt), () => say(t.remind, listen));
}
function end() { active = false; st = 'IDLE'; stopListen(); stateLabel('Tap the mic'); }

$('#mic').onclick = () => {
  if (active) { end(); speechSynthesis && speechSynthesis.cancel(); return; }
  active = true; st = 'ASK_ID'; acct = null; fails = 0; silence = 0; simple = false; $('#sms').style.display = 'none';
  prompt_();
};
$('#dbgin').addEventListener('keydown', e => { if (e.key === 'Enter' && active) { const v = e.target.value; e.target.value = ''; clearTimeout(silenceTimer); handle(v, 0.9); } });
window.__bb = { handle, T };
