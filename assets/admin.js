const S = { token: '', records: [], staff: [], user: null, today: '', tab: 'pending', shown: 30 };
try { S.token = sessionStorage.getItem('fp_token') || ''; } catch (e) {}
const setToken = v => { S.token = v; try { v ? sessionStorage.setItem('fp_token', v) : sessionStorage.removeItem('fp_token'); } catch (e) {} };
const dlg = $('#dlg');

/* ---------- login ---------- */
function showLogin() {
  setToken(''); S.records = [];
  $('#view').innerHTML = ''; if (dlg.open) dlg.close();
  $('#app').hidden = true; $('#login').hidden = false;
}
$('#loginForm').onsubmit = async e => {
  e.preventDefault();
  const btn = $('#loginForm button'); busy(btn, true);
  const res = await api('login', { email: $('#lemail').value, password: $('#lpass').value });
  busy(btn, false);
  afterLogin(res);
};
function afterLogin(res) {
  if (!res.ok) return toast(res.error, 'bad');
  setToken(res.token); $('#lpass').value = ''; lastPing = Date.now(); lastActive = Date.now();
  try { sessionStorage.setItem('fp_active', lastActive); } catch (e) {}
  load();
}
async function initGoogle() {   // script is only loaded when a client ID is configured
  const c = await api('config');
  if (!c.ok) return;
  if (c.passwordLogin === false) { $('#loginForm').hidden = true; $('#gbox p').hidden = true; }
  if (!c.googleClientId) return;
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onload = () => {
    google.accounts.id.initialize({ client_id: c.googleClientId,
      callback: async r => afterLogin(await api('googleLogin', { credential: r.credential })) });
    $('#gbox').hidden = false;
    google.accounts.id.renderButton($('#gbtn'), { theme: 'outline', size: 'large', width: Math.min(340, innerWidth - 70) });
  };
  document.head.append(s);
}

/* ---------- data ---------- */
async function call(action, data) {
  const res = await api(action, { ...data, token: S.token });
  if (res.auth) { showLogin(); toast(res.error, 'bad'); }
  return res;
}
async function load() {
  $('#login').hidden = true; $('#app').hidden = false;
  $('#stats').innerHTML = skeleton(4);
  $('#view').innerHTML = `<div class="grid">${skeleton(6)}</div>`;
  const res = await call('list');
  if (!res.ok) {
    if (!res.auth) { $('#stats').innerHTML = ''; $('#view').innerHTML = `<div class="empty">${esc(res.error)}<br><br><button class="btn" onclick="load()">Try again</button></div>`; }
    return;
  }
  Object.assign(S, { records: res.records, staff: res.staff, user: res.user, today: res.today });
  $('#who').textContent = res.user.name;
  render();
}
function upsert(rec) {
  const i = S.records.findIndex(r => r.id === rec.id);
  i < 0 ? S.records.push(rec) : S.records[i] = rec;
  render();
}

/* ---------- views ---------- */
function card(r) {
  const waiting = Math.max(0, Math.round((Date.parse(S.today) - Date.parse(r.createdAt.slice(0, 10))) / 864e5));
  const overdue = r.status === 'SCHEDULED' && r.apptDate < S.today;
  const msg = r.status === 'SCHEDULED'
    ? `Salam ${r.name}. Temujanji ${r.method} anda di KK Ayer Hitam: ${fmtDate(r.apptDate, 'ms')}, ${fmtTime(r.apptTime)}. Rujukan ${r.id}.`
    : `Salam ${r.name}. Kami dari KK Ayer Hitam berkenaan permohonan ${r.method} anda (${r.id}).`;
  const btn = (act, label, cls = 'ghost') => `<button class="btn sm ${cls}" data-act="${act}" data-id="${esc(r.id)}">${label}</button>`;
  return `<article class="card item">
    <div class="row between"><span class="badge ${esc(r.method)}">${esc(r.method)}</span><span class="badge ${esc(r.status)}">${overdue ? 'OUTCOME NEEDED' : esc(r.status)}</span></div>
    <div><h3>${esc(r.name)}</h3><div class="small muted">${esc(r.ic)} · ${esc(r.phone)}</div>
    ${r.apptDate ? `<div><b>${fmtDate(r.apptDate)} · ${fmtTime(r.apptTime)}</b></div><div class="small muted">${esc(r.moName)}</div>`
      : `<div class="small muted">Waiting ${waiting} day(s) · ${esc(r.id)}</div>`}
    ${r.notes ? `<div class="small">📝 ${esc(r.notes)}</div>` : ''}${r.moNote ? `<div class="small">🩺 ${esc(r.moNote)}</div>` : ''}</div>
    <div class="row">
      ${r.status === 'PENDING' ? btn('plot', 'Set date', '') : ''}
      ${r.status === 'SCHEDULED' ? btn('plot', 'Reschedule') + btn('COMPLETED', '✓ Done', '') + btn('NOSHOW', 'No-show') : ''}
      ${r.status === 'NOSHOW' ? btn('plot', 'Rebook') : ''}
      ${btn('edit', 'Edit')}
      <a class="btn sm ghost" target="_blank" rel="noopener" href="https://wa.me/6${encodeURIComponent(r.phone)}?text=${encodeURIComponent(msg)}">WhatsApp</a>
      ${['PENDING', 'SCHEDULED'].includes(r.status) ? btn('CANCELLED', 'Cancel', 'danger') : ''}
    </div></article>`;
}
function filtered() {
  const mine = $('#onlyMine').checked, q = $('#q').value.trim().toLowerCase(), st = $('#fstatus').value;
  const by = (a, b) => (a.apptDate + a.apptTime).localeCompare(b.apptDate + b.apptTime);
  if (S.tab === 'pending') return S.records.filter(r => r.status === 'PENDING').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (S.tab === 'schedule') return S.records.filter(r => r.status === 'SCHEDULED' && (!mine || r.moEmail === S.user.email)).sort(by);
  return S.records.filter(r => (!st || r.status === st) && (!q || [r.name, r.ic, r.phone, r.id].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
function render() {
  const month = S.today.slice(0, 7);
  const week = new Date(Date.parse(S.today) + 7 * 864e5).toISOString().slice(0, 10);
  const count = f => S.records.filter(f).length;
  $('#stats').innerHTML = [['Awaiting date', count(r => r.status === 'PENDING')], ['Today', count(r => r.status === 'SCHEDULED' && r.apptDate === S.today)],
    ['Next 7 days', count(r => r.status === 'SCHEDULED' && r.apptDate >= S.today && r.apptDate <= week)],
    ['Done this month', count(r => r.status === 'COMPLETED' && r.apptDate.startsWith(month))]]
    .map(([k, v]) => `<div class="card stat"><span class="small muted">${k}</span><b>${v}</b></div>`).join('');
  $('#filters').hidden = S.tab !== 'records';
  $('#mine').hidden = S.tab !== 'schedule';
  if (S.tab === 'analytics') { $('#view').innerHTML = analytics(); return; }
  const all = filtered(), list = all.slice(0, S.shown);
  let html = '', day = '';
  list.forEach(r => {
    if (S.tab === 'schedule' && r.apptDate !== day) {
      html += `${day ? '</div>' : ''}<h3 class="day">${r.apptDate === S.today ? 'Today · ' : ''}${fmtDate(r.apptDate)}</h3><div class="grid">`;
      day = r.apptDate;
    }
    html += card(r);
  });
  if (S.tab !== 'schedule') html = `<div class="grid">${html}</div>`; else if (day) html += '</div>';
  $('#view').innerHTML = list.length ? html : '<div class="empty">🌿 Nothing here yet.</div>';
}
// lazy loading: add more cards when the bottom comes into view
new IntersectionObserver(([e]) => {
  if (e.isIntersecting && !$('#app').hidden && S.tab !== 'analytics' && S.user && filtered().length > S.shown) { S.shown += 30; render(); }
}).observe($('#more'));

function analytics() {
  const R = S.records;
  if (!R.length) return '<div class="empty">No data yet.</div>';
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(S.today.slice(0, 7) + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 5 + i); return d.toISOString().slice(0, 7);
  });
  const per = months.map(m => ['Implanon', 'IUCD'].map(x => R.filter(r => r.method === x && r.createdAt.startsWith(m)).length));
  const max = Math.max(1, ...per.map(p => p[0] + p[1]));
  const done = R.filter(r => r.status === 'COMPLETED').length, miss = R.filter(r => r.status === 'NOSHOW').length;
  const waits = R.filter(r => r.apptDate).map(r => (Date.parse(r.apptDate) - Date.parse(r.createdAt.slice(0, 10))) / 864e5);
  const meter = (label, n, total) => `<div><div class="row between small"><span>${label}</span><b>${n}</b></div><div class="meter"><i style="width:${total ? n / total * 100 : 0}%"></i></div></div>`;
  return `<div class="grid">
    <section class="card stack"><h3>Requests, last 6 months</h3>
      <div class="bars">${per.map((p, i) => `<div><b>${p[0] + p[1]}</b><i style="height:${p[1] / max * 75}%;background:var(--iucd)"></i><i style="height:${p[0] / max * 75}%;background:var(--imp)"></i>${new Date(months[i] + '-01').toLocaleDateString('en', { month: 'short' })}</div>`).join('')}</div>
      <div class="small"><span class="dot" style="background:var(--imp)"></span>Implanon &nbsp; <span class="dot" style="background:var(--iucd)"></span>IUCD</div></section>
    <section class="card stack"><h3>Status</h3>${['PENDING', 'SCHEDULED', 'COMPLETED', 'NOSHOW', 'CANCELLED'].map(s => meter(s, R.filter(r => r.status === s).length, R.length)).join('')}</section>
    <section class="card stack"><h3>Method</h3>${['Implanon', 'IUCD'].map(m => meter(m, R.filter(r => r.method === m).length, R.length)).join('')}</section>
    <section class="card stack"><h3>Service quality</h3><dl class="kv">
      <dt>Average days, request to appointment</dt><dd>${waits.length ? (waits.reduce((a, b) => a + b, 0) / waits.length).toFixed(1) : '-'}</dd>
      <dt>No-show rate</dt><dd>${done + miss ? Math.round(miss / (done + miss) * 100) + '%' : '-'}</dd>
      <dt>Rescheduled at least once</dt><dd>${R.filter(r => Number(r.reschedules) > 0).length}</dd>
      <dt>Total requests</dt><dd>${R.length}</dd></dl></section></div>`;
}

/* ---------- dialogs ---------- */
const moOptions = sel => S.staff.map(s => `<option value="${esc(s.email)}" ${s.email === sel ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
const slotFields = (r = {}, required = true) => `
  <div class="two"><label>Date<input name="date" type="date" min="${S.today}" value="${r.apptDate >= S.today ? r.apptDate : ''}" ${required ? 'required' : ''}></label>
  <label>Time<input name="time" type="time" value="${esc(r.apptTime || '09:00')}" ${required ? 'required' : ''}></label></div>
  <div class="two"><label>Duration<select name="duration">${[15, 30, 45, 60].map(m => `<option value="${m}" ${m === Number(r.duration || 30) ? 'selected' : ''}>${m} min</option>`).join('')}</select></label>
  <label>MO<select name="moEmail">${moOptions(r.moEmail || S.user.email)}</select></label></div>`;
const patientFields = (r = {}) => `
  <div class="two"><label>ID type<select name="idType"><option value="IC">IC</option><option value="PASSPORT" ${r.idType === 'PASSPORT' ? 'selected' : ''}>Passport</option></select></label>
  <label>IC / Passport<input name="ic" value="${esc(r.ic)}" required></label></div>
  <label>Name<input name="name" value="${esc(r.name)}" required></label>
  <label>Phone<input name="phone" type="tel" inputmode="numeric" value="${esc(r.phone || '01')}" required></label>
  <label>Email (optional)<input name="email" type="email" value="${esc(r.email)}"></label>
  <label>Method<select name="method" required><option value="">— Choose —</option>${['Implanon', 'IUCD'].map(m => `<option ${m === r.method ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
  <label>Patient notes<textarea name="notes">${esc(r.notes)}</textarea></label>`;

function openForm(title, body, submitLabel, onSubmit) {
  dlg.innerHTML = `<form class="stack"><h2>${esc(title)}</h2>${body}<div class="two"><button type="button" class="btn ghost" data-close>Close</button><button class="btn">${esc(submitLabel)}</button></div></form>`;
  const f = $('form', dlg);
  $('[data-close]', dlg).onclick = () => dlg.close();
  const ph = $('[name=phone]', f); if (ph) bindPhone(ph);
  f.onsubmit = async e => {
    e.preventDefault();
    const btn = $('button:not([type=button])', f), data = Object.fromEntries(new FormData(f));
    busy(btn, true);
    let res = await onSubmit(data);
    if (res.code === 'CLASH' && confirm(res.error)) res = await onSubmit({ ...data, force: true });
    busy(btn, false);
    if (res.auth) return;
    if (!res.ok) { if (res.code === 'STALE') { dlg.close(); load(); } return toast(res.error, 'bad'); }
    dlg.close(); done(res);
  };
  dlg.showModal();
}
function done(res) {
  if (res.record) upsert(res.record);
  if (res.warnings?.length) return toast(res.warnings.join(' '), 'warn');
  if (res.record?.status === 'SCHEDULED' && res.emailed === false) return toast('Saved. No patient email: please send the WhatsApp message.', 'warn');
  toast('Saved');
}
function plot(r) {
  openForm(r.apptDate ? 'Reschedule' : 'Set appointment',
    `<p class="note"><b>${esc(r.name)}</b> · ${esc(r.method)}${r.apptDate ? `<br>Current: ${fmtDate(r.apptDate)} ${fmtTime(r.apptTime)}` : ''}</p>${slotFields(r)}
     <p class="small muted">Saving updates Google Calendar and emails the MO${r.email ? ' and patient' : ' (patient has no email)'}.</p>`,
    r.apptDate ? 'Reschedule' : 'Confirm', d => call('schedule', { ...d, id: r.id, updatedAt: r.updatedAt }));
}

$('#view').onclick = async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const r = S.records.find(x => x.id === b.dataset.id), act = b.dataset.act;
  if (act === 'plot') return plot(r);
  if (act === 'edit') return openForm('Edit record', patientFields(r) + `<label>MO note<textarea name="moNote">${esc(r.moNote)}</textarea></label>`, 'Save',
    d => call('update', { id: r.id, updatedAt: r.updatedAt, fields: d }));
  const label = { COMPLETED: 'mark as done', NOSHOW: 'mark as no-show', CANCELLED: 'cancel' }[act];
  if (!confirm(`${label[0].toUpperCase() + label.slice(1)}: ${r.name}?`)) return;
  busy(b, true);
  const res = await call('setStatus', { id: r.id, status: act, updatedAt: r.updatedAt });
  busy(b, false);
  if (res.ok) done(res); else if (!res.auth) { toast(res.error, 'bad'); if (res.code === 'STALE') load(); }
};
$('#add').onclick = () => openForm('Add patient', patientFields() + '<h3>Appointment (leave date empty to add to the waiting list)</h3>' + slotFields({}, false), 'Save',
  d => call('create', d));
$$('[data-tab]').forEach(b => b.onclick = () => {
  S.tab = b.dataset.tab; S.shown = 30;
  $$('[data-tab]').forEach(x => x.setAttribute('aria-selected', x === b));
  if (S.user) render();
});
['#q', '#fstatus', '#onlyMine'].forEach(s => $(s).addEventListener('input', () => { S.shown = 30; render(); }));
$('#refresh').onclick = load;
$('#logout').onclick = () => { api('logout', { token: S.token }); showLogin(); };
$('#csv').onclick = () => {
  const cols = ['id', 'createdAt', 'method', 'name', 'ic', 'phone', 'email', 'status', 'apptDate', 'apptTime', 'moName', 'notes', 'moNote'];
  const cell = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  // ="..." stops Excel dropping leading zeros from IC and phone
  const rows = filtered().map(r => cols.map(c => ['ic', 'phone'].includes(c) && /^[A-Z0-9]+$/.test(r[c]) ? `="${r[c]}"` : cell(r[c])).join(','));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + [cols.join(','), ...rows].join('\n')], { type: 'text/csv' }));
  a.download = `fp-appointments-${S.today}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
/* ---------- idle logout (matches IDLE_MINUTES on the server) ---------- */
const IDLE_MS = 30 * 60 * 1000;
let lastActive = Date.now(), lastPing = Date.now();
try { lastActive = Number(sessionStorage.getItem('fp_active')) || lastActive; } catch (e) {}
function checkIdle() {
  if (!S.token || Date.now() - lastActive < IDLE_MS) return false;
  api('logout', { token: S.token });
  showLogin(); toast('Logged out after 30 minutes without activity.', 'warn');
  return true;
}
function active() {
  if (checkIdle()) return;
  lastActive = Date.now();
  try { sessionStorage.setItem('fp_active', lastActive); } catch (e) {}
  // reading the page or filling a form makes no requests, so keep the server session alive
  if (S.token && lastActive - lastPing > 5 * 60 * 1000) { lastPing = lastActive; call('ping'); }
}
['pointerdown', 'keydown', 'scroll'].forEach(ev => addEventListener(ev, active, { passive: true }));
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkIdle(); });
setInterval(checkIdle, 30000);

initGoogle();
    (async () => {
      const m = /[#&]sso=([a-f0-9]{40})/.exec(location.hash);          // opened from SIAGA: one-time code in the link
      if (m) {
        history.replaceState(null, '', location.pathname + location.search);   // remove the code from the address bar
        $('#login').hidden = true; toast('Log masuk dari SIAGA…');
        const res = await api('ssoLogin', { code: m[1] });
        if (res.ok) return afterLogin(res);
        $('#login').hidden = false; toast(res.error, 'bad');
      }
      if (!checkIdle() && S.token) load();
    })();
