const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

async function api(action, data = {}) {
  if (/PASTE/.test(FP_CONFIG.API_URL)) return { ok: false, error: 'Setup needed: paste the web app URL into assets/config.js.' };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 45000);
  try {
    // text/plain avoids a CORS preflight, which Apps Script cannot answer
    const res = await fetch(FP_CONFIG.API_URL, { method: 'POST', signal: ctrl.signal,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, ...data }) });
    const body = await res.text();
    try { return JSON.parse(body); }
    catch (e) { return { ok: false, error: 'Unexpected server reply. Check the URL ends with /exec and web app access is "Anyone".' }; }
  } catch (e) {
    return { ok: false, error: 'No connection to the server. Check your internet and try again.' };
  } finally { clearTimeout(timer); }
}

function toast(msg, type = 'ok') {
  let box = $('#toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('role', 'status'); document.body.append(box); }
  const t = document.createElement('div');
  t.className = 'toast ' + type; t.textContent = msg;
  box.append(t);
  setTimeout(() => t.remove(), type === 'ok' ? 4000 : 8000);
}

function busy(btn, on) { btn.classList.toggle('busy', on); btn.disabled = on; }

const skeleton = (n = 3, cls = 'sk-card') => Array.from({ length: n }, () => `<div class="sk ${cls}" aria-hidden="true"></div>`).join('');

function fmtDate(d, lang = 'en') {
  if (!d) return '';
  return new Date(d + 'T00:00:00').toLocaleDateString(lang === 'ms' ? 'ms-MY' : 'en-MY',
    { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
function fmtTime(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
/** Digits only; a pasted or autofilled +60 / 60 prefix becomes 0. */
const cleanPhone = v => v.replace(/\D/g, '').replace(/^60(?=\d{8,10}$)/, '0').slice(0, 11);
/** Keeps the "01" prefix and allows digits only (leading zero kept because it stays text). */
function bindPhone(input) {
  input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, '').slice(0, 12); });
  input.addEventListener('change', () => { input.value = cleanPhone(input.value); });
}
