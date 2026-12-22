const T = {
  ms: { title: 'Temujanji Perancang Keluarga', subtitle: 'Implanon & IUCD. Hantar permohonan, doktor akan tetapkan tarikh dan masa.',
    step1: 'Semak rekod anda', ic: 'Kad Pengenalan', passport: 'Pasport', icLabel: 'No. Kad Pengenalan (12 digit)', ppLabel: 'No. Pasport',
    next: 'Seterusnya', step2: 'Maklumat anda', found: 'Rekod dijumpai. Sila semak maklumat anda. Nombor bertanda * diambil daripada rekod klinik; tukar jika sudah berubah.',
    name: 'Nama penuh', phone: 'No. telefon', email: 'E-mel (untuk menerima tarikh)', method: 'Kaedah', choose: '— Pilih —', notes: 'Catatan (tidak wajib)',
    back: 'Kembali', review: 'Semak', step3: 'Sahkan permohonan', submit: 'Hantar permohonan', privacy: 'Maklumat anda digunakan untuk urusan temujanji klinik sahaja.',
    badIc: 'No. KP mesti 12 digit.', badPp: 'Masukkan no. pasport yang sah.', badName: 'Masukkan nama penuh.', badPhone: 'Masukkan no. telefon yang sah, cth. 0123456789.',
    badEmail: 'E-mel tidak sah. Betulkan atau kosongkan.', badMethod: 'Pilih Implanon atau IUCD.',
    sent: 'Permohonan dihantar', ref: 'No. rujukan', t1: 'Permohonan diterima', t2: 'Menunggu tarikh daripada doktor', t3: 'Temujanji disahkan',
    willMail: 'Tarikh dan masa akan dihantar ke e-mel anda.', willCall: 'Klinik akan menghubungi anda melalui telefon / WhatsApp.',
    open: 'Anda sudah ada permohonan', change: 'Untuk menukar atau membatalkan, sila hubungi klinik', again: 'Selesai', date: 'Tarikh', time: 'Masa' },
  en: { title: 'Family Planning Appointment', subtitle: 'Implanon & IUCD. Send a request and a doctor will set your date and time.',
    step1: 'Check your record', ic: 'IC', passport: 'Passport', icLabel: 'IC number (12 digits)', ppLabel: 'Passport number',
    next: 'Next', step2: 'Your details', found: 'Record found. Please check your details. Values with * come from clinic records; change them if outdated.',
    name: 'Full name', phone: 'Phone number', email: 'Email (optional)', method: 'Method', choose: '— Choose —', notes: 'Notes (optional)',
    back: 'Back', review: 'Review', step3: 'Confirm your request', submit: 'Send request', privacy: 'Your details are used only for your clinic appointment.',
    badIc: 'IC must be 12 digits.', badPp: 'Enter a valid passport number.', badName: 'Enter your full name.', badPhone: 'Enter a valid phone number, e.g. 0123456789.',
    badEmail: 'Email looks incorrect. Fix it or leave it empty.', badMethod: 'Choose Implanon or IUCD.',
    sent: 'Request sent', ref: 'Reference', t1: 'Request received', t2: 'Waiting for the doctor to set a date', t3: 'Appointment confirmed',
    willMail: 'Your date and time will be emailed to you.', willCall: 'The clinic will contact you by phone / WhatsApp.',
    open: 'You already have a request', change: 'To change or cancel, please contact the clinic', again: 'Done', date: 'Date', time: 'Time' }
};
let lang = 'ms';
try { lang = localStorage.getItem('fp_lang') || 'ms'; } catch (e) {}
const t = k => T[lang][k];
const state = { idType: 'IC', ic: '', found: null, result: null };

function paint() {
  document.documentElement.lang = lang;
  $$('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  $('#lang').textContent = lang === 'ms' ? 'English' : 'Bahasa Melayu';
  $('#icLabel').textContent = t(state.idType === 'IC' ? 'icLabel' : 'ppLabel');
  if (!$('#s3').hidden) summary();
  if (!$('#done').hidden) finish(state.result);
}
function show(id, step) {
  ['s1', 'loading', 's2', 's3', 'done'].forEach(x => { $('#' + x).hidden = x !== id; });
  $$('.steps span').forEach((s, i) => s.classList.toggle('on', i < step));
  $('#' + id).classList.add('fade');
  scrollTo({ top: 0, behavior: 'smooth' });
}
$('#lang').onclick = () => { lang = lang === 'ms' ? 'en' : 'ms'; try { localStorage.setItem('fp_lang', lang); } catch (e) {} paint(); };

$$('[data-type]').forEach(b => b.onclick = () => {
  state.idType = b.dataset.type;
  $$('[data-type]').forEach(x => x.setAttribute('aria-pressed', x === b));
  const ic = $('#ic'); ic.value = ''; ic.inputMode = state.idType === 'IC' ? 'numeric' : 'text';
  paint(); ic.focus();
});
// IC is handled as text, so leading zeros (e.g. 05....) are never lost
$('#ic').addEventListener('input', e => {
  const raw = e.target.value.toUpperCase();
  if (state.idType === 'PASSPORT') { e.target.value = raw.replace(/[^A-Z0-9]/g, '').slice(0, 14); return; }
  const d = raw.replace(/\D/g, '').slice(0, 12);
  e.target.value = [d.slice(0, 6), d.slice(6, 8), d.slice(8)].filter(Boolean).join('-');
});

$('#s1').onsubmit = async e => {
  e.preventDefault();
  const ic = $('#ic').value.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (state.idType === 'IC' ? !/^\d{12}$/.test(ic) : ic.length < 6) return toast(t(state.idType === 'IC' ? 'badIc' : 'badPp'), 'bad');
  $('#loading').innerHTML = skeleton(4, 'sk-line');
  show('loading', 1);
  const res = await api('lookup', { ic, idType: state.idType });
  if (!res.ok) { show('s1', 1); return toast(res.error, 'bad'); }
  if (res.existing) { state.result = { existing: res.existing }; finish(state.result); return show('done', 3); }
  if (ic !== state.ic) { $('#s2').reset(); $('#phone').value = '01'; }   // never carry details to another IC
  state.ic = ic; state.found = res.found;
  if (res.found) {
    $('#name').value = res.found.name;
    if (res.found.phone) $('#phone').value = res.found.phone;
    $('#email').value = res.found.email || '';
  }
  $('#foundNote').hidden = !res.found;
  show('s2', 2);
};
$('#phone').addEventListener('input', e => {
  if (!e.target.value.includes('*')) e.target.value = e.target.value.replace(/\D/g, '').slice(0, 12);
});
// typing over a masked value replaces it completely
['#phone', '#email'].forEach(s => $(s).addEventListener('focus', e => {
  if (e.target.value.includes('*')) e.target.value = s === '#phone' ? '01' : '';
}));
// left untouched after tapping in: put the value from the record back
['phone', 'email'].forEach(k => $('#' + k).addEventListener('blur', e => {
  if (['', '01'].includes(e.target.value) && state.found?.[k]?.includes('*')) e.target.value = state.found[k];
}));

function form() {
  const raw = $('#phone').value.trim(), phone = raw.includes('*') ? raw : cleanPhone(raw), email = $('#email').value.trim();
  return { idType: state.idType, ic: state.ic, name: $('#name').value.trim(), method: $('#method').value, notes: $('#notes').value.trim(),
    phone, email, website: $('#website').value,
    usePrimaPhone: phone.includes('*') && phone === state.found?.phone,
    usePrimaEmail: email.includes('*') && email === state.found?.email };
}
function summary() {
  const d = form();
  $('#summary').innerHTML = [[t(d.idType === 'IC' ? 'ic' : 'passport'), d.ic], [t('name'), d.name.toUpperCase()], [t('phone'), d.phone],
    [t('email'), d.email || '-'], [t('method'), d.method], [t('notes'), d.notes || '-']]
    .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
}
$('#s2').onsubmit = e => {
  e.preventDefault();
  const d = form();
  const err = d.name.length < 3 ? 'badName'
    : !d.usePrimaPhone && !/^0\d{8,10}$/.test(d.phone) ? 'badPhone'
    : d.email && !d.usePrimaEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email) ? 'badEmail'
    : !d.method ? 'badMethod' : null;
  if (err) return toast(t(err), 'bad');
  summary(); show('s3', 3);
};
$$('[data-back]').forEach(b => b.onclick = () => show(b.dataset.back, b.dataset.back === 's1' ? 1 : 2));

$('#send').onclick = async e => {
  const btn = e.currentTarget, d = form();
  busy(btn, true);
  const res = await api('submit', d);
  busy(btn, false);
  if (!res.ok) return toast(res.error, 'bad');
  state.result = { id: res.id, email: !!d.email };
  finish(state.result); show('done', 3);
};

function finish(r) {
  const x = r.existing;
  const scheduled = x && x.status === 'SCHEDULED';
  const contact = FP_CONFIG.CLINIC_PHONE ? ` (<a href="tel:${esc(FP_CONFIG.CLINIC_PHONE)}">${esc(FP_CONFIG.CLINIC_PHONE)}</a>)` : '';
  $('#done').innerHTML = `
    <div class="tick">${x ? '📋' : '✓'}</div>
    <h2 style="text-align:center">${t(x ? 'open' : 'sent')}</h2>
    <dl class="kv"><dt>${t('ref')}</dt><dd>${esc(x ? x.id : r.id)}</dd>
      ${x ? `<dt>${t('method')}</dt><dd>${esc(x.method)}</dd>` : ''}
      ${scheduled ? `<dt>${t('date')}</dt><dd>${fmtDate(x.date, lang)}</dd><dt>${t('time')}</dt><dd>${fmtTime(x.time)}</dd>` : ''}</dl>
    <ul class="timeline"><li class="done">${t('t1')}</li><li class="${scheduled ? 'done' : ''}">${t('t2')}</li><li class="${scheduled ? 'done' : ''}">${t('t3')}</li></ul>
    <p class="note">${x ? t('change') + contact + '.' : t(r.email ? 'willMail' : 'willCall')}</p>
    <button class="btn block ghost" type="button" onclick="location.reload()">${t('again')}</button>`;
}
paint();
