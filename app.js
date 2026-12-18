'use strict';

const TYPES = [
  { id: 'sale', name: 'بيع', fields: [['who', 'العميل'], ['item', 'الصنف']] },
  { id: 'customer', name: 'عميل', fields: [['phone', 'التليفون'], ['place', 'المكان']] },
  { id: 'expense', name: 'مصروف', fields: [['to', 'دفعت لمين'], ['why', 'على إيه']] },
  { id: 'price', name: 'سعر', fields: [['item', 'الصنف'], ['src', 'المصدر']] },
  { id: 'task', name: 'مهمة', fields: [['with', 'مع مين'], ['when', 'ميعادها']] },
  { id: 'note', name: 'ملاحظة', fields: [['text', 'الملاحظة']] }
];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const KEY = 'daftar.v1.';
const WINDOW = 6;

const pad = n => String(n).padStart(2, '0');
const todayIso = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const ymOf = iso => String(iso).slice(0, 7);
const shiftYm = (ym, delta) => { const p = ym.split('-').map(Number); const d = new Date(p[0], p[1] - 1 + delta, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const monthName = ym => MONTHS[Number(ym.slice(5, 7)) - 1] + ' ' + ym.slice(0, 4);
const dayName = iso => Number(iso.slice(8, 10)) + ' ' + MONTHS[Number(iso.slice(5, 7)) - 1];
const fmt = v => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(Number(v) || 0);
const typeOf = id => TYPES.find(t => t.id === id) || TYPES[TYPES.length - 1];
const countLabel = n => n === 1 ? 'ملاحظة واحدة' : n === 2 ? 'ملاحظتين' : n <= 10 ? fmt(n) + ' ملاحظات' : fmt(n) + ' ملاحظة';
const timesLabel = n => n === 1 ? 'مرة واحدة' : n === 2 ? 'مرتين' : n <= 10 ? fmt(n) + ' مرات' : fmt(n) + ' مرة';
const sumOf = note => (note.n || []).reduce((s, r) => s + (Number(r[1]) || 0), 0);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const newId = () => 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

const svg = (d, extra) => '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + d + '</svg>';
const ICONS = {
  book: svg('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v18H6.5A2.5 2.5 0 0 1 4 18.5z"/><path d="M8 7h7M8 11h5"/>', ' width="17" height="17"'),
  list: svg('<rect x="3.5" y="4" width="17" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  chart: svg('<path d="M4 19h16"/><path d="M7.5 16V10M12 16V5.5M16.5 16v-3.5"/>'),
  moon: svg('<path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4"/>'),
  right: svg('<path d="m9 5 7 7-7 7"/>'),
  left: svg('<path d="m15 5-7 7 7 7"/>'),
  pencil: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/>', ' width="16" height="16"'),
  trash: svg('<path d="M4 7h16M9.5 7V4h5v3M6.5 7l1 13h9l1-13"/>', ' width="16" height="16"')
};

const THEME_KEY = 'daftar.theme';
function systemDark() { return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); }
function currentTheme() {
  try { const saved = localStorage.getItem(THEME_KEY); if (saved === 'dark' || saved === 'light') return saved; } catch (e) {}
  return systemDark() ? 'dark' : 'light';
}
function applyTheme() { document.documentElement.setAttribute('data-theme', currentTheme()); }
function isDark() { return currentTheme() === 'dark'; }

const initialTab = (location.hash || '').replace('#', '');
const state = {
  tab: ['form', 'analysis'].indexOf(initialTab) >= 0 ? initialTab : 'list', ym: ymOf(todayIso()), filter: 'all', editId: null,
  draft: null, confirmId: null, msg: '', flash: '', importMsg: '', installable: false
};
let deferredPrompt = null;

function readMonth(ym) {
  try { const raw = localStorage.getItem(KEY + ym); const arr = raw ? JSON.parse(raw) : []; return Array.isArray(arr) ? arr : []; }
  catch (e) { return []; }
}
function writeMonth(ym, arr) {
  try { localStorage.setItem(KEY + ym, JSON.stringify(arr)); return true; } catch (e) { return false; }
}
function monthsWindow() { const out = []; for (let i = 0; i < WINDOW; i++) out.push(shiftYm(state.ym, -i)); return out; }
function emptyDraft() {
  const cur = ymOf(todayIso());
  return { d: state.ym === cur ? todayIso() : state.ym + '-01', t: 'sale', h: '', f: {}, n: [{ l: '', v: '' }] };
}
function draftTotal(draft) { return draft.n.reduce((s, r) => s + (Number(r.v) || 0), 0); }

function saveNote() {
  const d = state.draft;
  const title = (d.h || '').trim();
  const filledFields = Object.keys(d.f || {}).some(k => String(d.f[k] || '').trim() !== '');
  const nums = (d.n || []).map(r => [String(r.l || '').trim(), Number(r.v)])
    .filter(r => r[0] !== '' || (Number.isFinite(r[1]) && r[1] !== 0));
  if (!title && !filledFields && !nums.length) { state.msg = 'اكتب عنوان أو بيان الأول.'; return render(); }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.d)) { state.msg = 'التاريخ مش مظبوط. اختار تاريخ من التقويم.'; return render(); }
  const targetYm = ymOf(d.d);
  if (monthsWindow().indexOf(targetYm) < 0) { state.msg = 'التاريخ ده في ' + monthName(targetYm) + '، وده بره آخر ٦ شهور. غيّر التاريخ.'; return render(); }
  const fields = {};
  Object.keys(d.f || {}).forEach(k => { const v = String(d.f[k] || '').trim(); if (v) fields[k] = v; });
  const note = { i: state.editId || newId(), d: d.d, t: d.t, h: title, f: fields, n: nums };
  if (state.editId) {
    monthsWindow().forEach(ym => {
      const arr = readMonth(ym);
      if (arr.some(n => n.i === state.editId)) writeMonth(ym, arr.filter(n => n.i !== state.editId));
    });
  }
  const target = readMonth(targetYm).filter(n => n.i !== note.i);
  target.unshift(note);
  const ok = writeMonth(targetYm, target);
  state.flash = ok ? (state.editId ? 'اتعدلت الملاحظة' : 'اتحفظت الملاحظة') : 'مش قادر يحفظ. المساحة في المتصفح ممكن تكون مليانة.';
  state.editId = null;
  state.draft = null;
  state.msg = '';
  state.ym = targetYm;
  state.tab = 'list';
  render();
}

function removeNote(id) {
  monthsWindow().forEach(ym => {
    const arr = readMonth(ym);
    if (arr.some(n => n.i === id)) writeMonth(ym, arr.filter(n => n.i !== id));
  });
  state.confirmId = null;
  render();
}

function monthBar() {
  const cur = ymOf(todayIso());
  return '<div class="monthbar">' +
    '<button class="chipnav" data-act="prevmonth" type="button" aria-label="الشهر السابق">' + ICONS.right + '</button>' +
    '<div class="monthname">' + esc(monthName(state.ym)) + '</div>' +
    '<button class="chipnav" data-act="nextmonth" type="button" aria-label="الشهر التالي">' + ICONS.left + '</button>' +
    '</div>' +
    (state.ym !== cur ? '<div style="text-align:center;margin:-8px 0 12px"><button class="linkbtn" data-act="today" type="button">ارجع للشهر الحالي</button></div>' : '');
}

function renderList() {
  const notes = readMonth(state.ym);
  const total = notes.reduce((s, n) => s + sumOf(n), 0);
  const visible = (state.filter === 'all' ? notes : notes.filter(n => n.t === state.filter)).slice()
    .sort((a, b) => (a.d === b.d ? (a.i < b.i ? 1 : -1) : (a.d < b.d ? 1 : -1)));
  const chips = [{ v: 'all', n: 'الكل' }].concat(TYPES.map(t => ({ v: t.id, n: t.name })))
    .map(c => '<button class="chip" type="button" data-act="filter" data-v="' + c.v + '" aria-pressed="' + (state.filter === c.v) + '">' + esc(c.n) + '</button>').join('');
  const cards = visible.map(note => {
    const t = typeOf(note.t);
    const fields = t.fields.filter(f => String((note.f || {})[f[0]] || '').trim() !== '');
    const nums = (note.n || []);
    return '<li class="note">' +
      '<div class="notetop"><span class="tag">' + esc(t.name) + '</span><span class="date">' + esc(dayName(note.d)) + '</span></div>' +
      (note.h ? '<div class="title">' + esc(note.h) + '</div>' : '') +
      fields.map(f => '<div class="field"><span class="label">' + esc(f[1]) + '</span><span class="value">' + esc(note.f[f[0]]) + '</span></div>').join('') +
      (nums.length ? '<div class="nums">' + nums.map(r => '<div class="num"><span class="label">' + esc(r[0] || 'بند') + '</span><span class="nvalue">' + fmt(r[1]) + '</span></div>').join('') +
        '<div class="total"><span>الإجمالي</span><span class="nvalue">' + fmt(sumOf(note)) + '</span></div></div>' : '') +
      '<div class="actions">' + (state.confirmId === note.i
        ? '<button class="btn small danger" type="button" data-act="delete" data-id="' + note.i + '">' + ICONS.trash + 'امسحها خلاص</button><button class="btn small ghost" type="button" data-act="canceldelete">سيبها</button>'
        : '<button class="btn small ghost" type="button" data-act="edit" data-id="' + note.i + '">' + ICONS.pencil + 'تعديل</button><button class="btn small ghost" type="button" data-act="askdelete" data-id="' + note.i + '">' + ICONS.trash + 'حذف</button>') +
      '</div></li>';
  }).join('');
  return '<h2>دفتر الشهر</h2>' + monthBar() +
    '<div class="summary"><span>' + countLabel(notes.length) + '</span><span class="sep"></span><span>إجمالي الشهر <b>' + fmt(total) + '</b></span></div>' +
    '<div class="chips">' + chips + '</div>' +
    (state.flash ? '<div class="callout"><b>' + esc(state.flash) + '</b><p>بقت في دفتر الشهر.</p></div>' : '') +
    (visible.length ? '<ul class="notes">' + cards + '</ul>' : '<p class="empty">مفيش ملاحظات في ' + esc(monthName(state.ym)) + '. اضغط «إضافة» واكتب أول واحدة.</p>') +
    '';
}

function renderForm() {
  const d = state.draft;
  const t = typeOf(d.t);
  const chips = TYPES.map(x => '<button class="chip" type="button" data-act="type" data-v="' + x.id + '" aria-pressed="' + (d.t === x.id) + '">' + esc(x.name) + '</button>').join('');
  const fields = t.fields.map(f =>
    '<label class="flabel" for="f-' + f[0] + '">' + esc(f[1]) + '</label>' +
    '<input class="input" id="f-' + f[0] + '" data-input="f:' + f[0] + '" value="' + esc(d.f[f[0]] || '') + '" autocomplete="off">').join('');
  const rows = d.n.map((r, i) =>
    '<div class="row">' +
    '<input class="input" data-input="n:' + i + ':l" value="' + esc(r.l) + '" placeholder="اسم البند" aria-label="بند ' + (i + 1) + '" autocomplete="off">' +
    '<input class="input value-input" data-input="n:' + i + ':v" value="' + esc(r.v) + '" inputmode="decimal" dir="ltr" placeholder="0" aria-label="مبلغ ' + (i + 1) + '" autocomplete="off">' +
    '<button class="del" type="button" data-act="delrow" data-i="' + i + '" aria-label="امسح البند">×</button>' +
    '</div>').join('');
  return '<h2>' + (state.editId ? 'تعديل ملاحظة' : 'ملاحظة جديدة') + '</h2>' +
    '<div class="flabel">النوع</div><div class="chips">' + chips + '</div>' +
    '<label class="flabel" for="f-h">العنوان</label><input class="input" id="f-h" data-input="h" value="' + esc(d.h) + '" placeholder="مثال: بيع 500 كتكوت" autocomplete="off">' +
    '<label class="flabel" for="f-d">التاريخ</label><input class="input" id="f-d" type="date" data-input="d" value="' + esc(d.d) + '">' +
    '<hr>' + fields + '<hr>' +
    '<h3>الأرقام</h3><p class="empty">كل بند ورقمه، والجمع بيتحسب لوحده.</p>' +
    '<div class="rows">' + rows + '</div>' +
    '<div class="rowactions"><button class="btn small" type="button" data-act="addrow">إضافة بند</button>' +
    '<span class="livetotal">الإجمالي <b class="strong" id="live-total">' + fmt(draftTotal(d)) + '</b></span></div>' +
    (state.msg ? '<div class="callout warn"><b>' + esc(state.msg) + '</b>ظبط البيانات وجرّب تحفظ تاني.</div>' : '') +
    '<div class="savebar"><button class="btn primary" type="button" data-act="save">' + (state.editId ? 'احفظ التعديل' : 'احفظ الملاحظة') + '</button>' +
    '<button class="btn" type="button" data-act="cancel">إلغاء</button></div>';
}

function renderAnalysis() {
  const months = monthsWindow();
  const notes = readMonth(months[0]);
  const prev = readMonth(months[1]);
  const total = notes.reduce((s, n) => s + sumOf(n), 0);
  const prevTotal = prev.reduce((s, n) => s + sumOf(n), 0);
  const totals = months.map(ym => readMonth(ym).reduce((s, n) => s + sumOf(n), 0));
  const byLabel = {};
  notes.forEach(n => (n.n || []).forEach(r => {
    const k = String(r[0] || '').trim();
    if (!k) return;
    byLabel[k] = byLabel[k] || { count: 0, total: 0 };
    byLabel[k].count++;
    byLabel[k].total += Number(r[1]) || 0;
  }));
  const labels = Object.keys(byLabel).map(k => [k, byLabel[k]]).sort((a, b) => b[1].count - a[1].count || b[1].total - a[1].total);
  const byType = TYPES.map(t => ({ t: t, count: notes.filter(n => n.t === t.id).length, total: notes.filter(n => n.t === t.id).reduce((s, n) => s + sumOf(n), 0) }))
    .filter(r => r.count > 0).sort((a, b) => b.total - a.total || b.count - a.count);
  const diff = total - prevTotal;
  const pct = prevTotal > 0 ? Math.round((diff / prevTotal) * 100) : null;
  const maxTotal = Math.max.apply(null, totals.concat([1]));
  const chart = months.slice().reverse().map((ym, idx) => {
    const i = months.length - 1 - idx;
    return '<div class="bar-row' + (i === 0 ? ' current' : '') + '"><span class="label">' + esc(MONTHS[Number(ym.slice(5, 7)) - 1]) + '</span>' +
      '<span class="bar-track"><span class="bar-fill" style="width:' + Math.round((totals[i] / maxTotal) * 100) + '%"></span></span>' +
      '<span class="nvalue">' + fmt(totals[i]) + '</span></div>';
  }).join('');
  return '<h2>تحليل الشهر</h2>' + monthBar() +
    '<div class="facts">' +
    '<div class="fact"><span class="label">الإجمالي</span><span class="value">' + fmt(total) + '</span></div>' +
    '<div class="fact"><span class="label">الملاحظات</span><span class="value">' + fmt(notes.length) + '</span></div>' +
    '<div class="fact"><span class="label">المتوسط</span><span class="value">' + (notes.length ? fmt(Math.round(total / notes.length)) : '0') + '</span></div>' +
    '<div class="fact"><span class="label">أكتر بند اتكرر</span><span class="value">' + (labels.length ? esc(labels[0][0]) + '، ' + timesLabel(labels[0][1].count) : 'مفيش بنود') + '</span></div>' +
    '</div>' +
    '<div class="callout"><b>المقارنة بالشهر اللي فات</b>' + (prev.length || prevTotal > 0
      ? '<div class="num"><span class="label">الشهر اللي فات، ' + esc(monthName(months[1])) + '</span><span class="nvalue">' + fmt(prevTotal) + '</span></div>' +
        '<div class="num"><span class="label">الشهر ده، ' + esc(monthName(months[0])) + '</span><span class="nvalue">' + fmt(total) + '</span></div>' +
        '<div class="total"><span>' + (diff === 0 ? 'الفرق' : diff > 0 ? 'الزيادة' : 'النقص') + '</span><span class="nvalue">' +
        (diff === 0 ? 'زي ما هو' : '<span class="ltr">' + fmt(Math.abs(diff)) + (pct === null ? '' : ' (' + (pct > 0 ? '+' : '') + pct + '%)') + '</span>') + '</span></div>'
      : '<p>مفيش بيانات في ' + esc(monthName(months[1])) + '، فمفيش مقارنة.</p>') +
    '</div>' +
    (totals.some(v => v > 0) ? '<div class="chart"><h3>إجمالي آخر ٦ شهور</h3>' + chart + '</div>' : '') +
    '<h3>بالتفصيل</h3>' + (byType.length
      ? '<ul class="breakdown">' + byType.map(r => '<li><span class="label">' + esc(r.t.name) + '</span><span class="bcount">' + countLabel(r.count) + '</span><span class="nvalue">' + fmt(r.total) + '</span></li>').join('') + '</ul>'
      : '<p class="empty">مفيش ملاحظات في الشهر ده لسه.</p>') +
    (labels.length ? '<h3>أكتر البنود</h3><ul class="breakdown">' + labels.slice(0, 5).map(l =>
      '<li><span class="label">' + esc(l[0]) + '</span><span class="bcount">' + timesLabel(l[1].count) + '</span><span class="nvalue">' + fmt(l[1].total) + '</span></li>').join('') + '</ul>' : '') +
    backupBlock(months);
}

function backupBlock(months) {
  const data = { v: 1, months: {} };
  months.forEach(ym => { data.months[ym] = readMonth(ym); });
  const json = JSON.stringify(data, null, 1);
  return '<details class="backup"><summary>نسخة احتياطية</summary>' +
    '<p>دي كل ملاحظات آخر ٦ شهور في نص واحد. انسخه واحفظه، ولو غيّرت الجهاز الصقه تحت واسترجع.</p>' +
    '<textarea class="json" readonly aria-label="نسخة احتياطية" id="export-box">' + esc(json) + '</textarea>' +
    '<button class="btn small" type="button" data-act="copy">انسخ النسخة</button>' +
    '<textarea class="json" id="import-box" aria-label="استرجاع نسخة" placeholder="الصق النسخة هنا للاسترجاع"></textarea>' +
    '<button class="btn small" type="button" data-act="restore">استرجع</button>' +
    (state.importMsg ? '<p class="status">' + esc(state.importMsg) + '</p>' : '') +
    '</details>';
}

function render() {
  if (!state.draft) state.draft = emptyDraft();
  const tabs = [['list', 'ملاحظاتي', ICONS.list], ['form', 'إضافة', ICONS.plus], ['analysis', 'تحليل الشهر', ICONS.chart]]
    .map(t => '<button class="tab" type="button" role="tab" aria-selected="' + (state.tab === t[0]) + '" data-act="tab" data-v="' + t[0] + '">' + t[2] + '<span>' + esc(t[1]) + '</span></button>').join('');
  const body = state.tab === 'form' ? renderForm() : state.tab === 'analysis' ? renderAnalysis() : renderList();
  const install = state.installable
    ? '<div class="callout"><b>ثبّت التطبيق على الشاشة الرئيسية</b><p>يفتح من غير شريط المتصفح ويشتغل من غير نت.</p><div style="margin-top:10px"><button class="btn small primary" type="button" data-act="install">تثبيت</button></div></div>'
    : '';
  const bottom = state.tab === 'list' ? '<div class="bottombar"><button class="btn primary" type="button" data-act="new">' + ICONS.plus + 'أضف ملاحظة</button></div>' : '';
  document.getElementById('app').innerHTML =
    '<header class="topbar">' +
      '<div class="topbar-row">' +
        '<div class="brand"><span class="brand-mark">' + ICONS.book + '</span><h1>دفتر أنور</h1></div>' +
        '<button class="iconbtn" type="button" data-act="theme" aria-label="تبديل الوضع الليلي">' + (isDark() ? ICONS.sun : ICONS.moon) + '</button>' +
      '</div>' +
      '<div class="tabs" role="tablist">' + tabs + '</div>' +
    '</header>' +
    '<main class="content">' +
      (state.tab === 'list' ? '<p class="intro">ملاحظاتك وأرقامك في مكان واحد. اكتب البنود والأرقام، والجمع يطلع لوحده، وآخر الشهر تلاقي التحليل جاهز.</p>' : '') +
      (state.tab === 'list' ? install : '') + body +
      '<div class="closing">الدفتر شغال على الجهاز ده لوحده، ومفيش حاجة بتتبعت منه لأي حد. خد نسخة احتياطية كل شهر.</div>' +
    '</main>' + bottom;
  attachInputs();
}

function attachInputs() {
  document.querySelectorAll('[data-input]').forEach(el => {
    el.addEventListener('input', () => {
      const spec = el.getAttribute('data-input');
      const d = state.draft;
      if (spec === 'h') d.h = el.value;
      else if (spec === 'd') d.d = el.value;
      else if (spec.indexOf('f:') === 0) d.f[spec.slice(2)] = el.value;
      else if (spec.indexOf('n:') === 0) {
        const p = spec.split(':');
        d.n[Number(p[1])][p[2]] = el.value;
        const live = document.getElementById('live-total');
        if (live) live.textContent = fmt(draftTotal(d));
      }
    });
  });
}

document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const act = el.getAttribute('data-act');
  const v = el.getAttribute('data-v');
  const id = el.getAttribute('data-id');
  if (act === 'tab') {
    state.tab = v; state.msg = ''; state.flash = '';
    if (v === 'form') { state.editId = null; state.draft = emptyDraft(); }
  } else if (act === 'prevmonth') { state.ym = shiftYm(state.ym, -1); state.confirmId = null; state.flash = ''; }
  else if (act === 'nextmonth') { state.ym = shiftYm(state.ym, 1); state.confirmId = null; state.flash = ''; }
  else if (act === 'today') { state.ym = ymOf(todayIso()); state.flash = ''; }
  else if (act === 'filter') { state.filter = v; }
  else if (act === 'new') { state.tab = 'form'; state.editId = null; state.draft = emptyDraft(); state.msg = ''; state.flash = ''; }
  else if (act === 'edit') {
    const note = readMonth(state.ym).find(n => n.i === id);
    if (note) {
      state.draft = { d: note.d, t: note.t, h: note.h || '', f: Object.assign({}, note.f || {}), n: (note.n || []).map(r => ({ l: r[0], v: String(r[1]) })) };
      if (!state.draft.n.length) state.draft.n = [{ l: '', v: '' }];
      state.editId = id; state.tab = 'form'; state.msg = ''; state.flash = '';
    }
  } else if (act === 'askdelete') { state.confirmId = id; }
  else if (act === 'canceldelete') { state.confirmId = null; }
  else if (act === 'delete') { return removeNote(id); }
  else if (act === 'type') { state.draft.t = v; state.msg = ''; }
  else if (act === 'addrow') { state.draft.n.push({ l: '', v: '' }); }
  else if (act === 'delrow') {
    const i = Number(el.getAttribute('data-i'));
    state.draft.n.splice(i, 1);
    if (!state.draft.n.length) state.draft.n.push({ l: '', v: '' });
  } else if (act === 'save') { return saveNote(); }
  else if (act === 'cancel') { state.editId = null; state.draft = emptyDraft(); state.msg = ''; state.tab = 'list'; }
  else if (act === 'copy') {
    const box = document.getElementById('export-box');
    if (box) {
      box.select();
      const done = () => { state.importMsg = 'النسخة اتنسخت.'; render(); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(box.value).then(done).catch(() => { try { document.execCommand('copy'); done(); } catch (e) { state.importMsg = 'النسخ مش شغال، حدد النص وانسخه بإيدك.'; render(); } });
      else { try { document.execCommand('copy'); done(); } catch (e) { state.importMsg = 'النسخ مش شغال، حدد النص وانسخه بإيدك.'; render(); } }
      return;
    }
  } else if (act === 'restore') {
    const box = document.getElementById('import-box');
    let parsed = null;
    try { parsed = JSON.parse(box ? box.value : ''); } catch (e) { parsed = null; }
    if (!parsed || !parsed.months) { state.importMsg = 'النص مش نسخة صحيحة.'; return render(); }
    let added = 0;
    Object.keys(parsed.months).forEach(ym => {
      const rows = parsed.months[ym];
      if (!Array.isArray(rows) || !rows.length) return;
      const have = readMonth(ym);
      const ids = have.map(n => n.i);
      const fresh = rows.filter(n => n && typeof n.i === 'string' && ids.indexOf(n.i) < 0);
      if (fresh.length) { writeMonth(ym, fresh.concat(have)); added += fresh.length; }
    });
    state.importMsg = added ? 'اترجع ' + added + ' ملاحظة.' : 'مفيش ملاحظات جديدة في النسخة دي.';
    return render();
  } else if (act === 'theme') {
    try { localStorage.setItem(THEME_KEY, isDark() ? 'light' : 'dark'); } catch (e) {}
    applyTheme();
  } else if (act === 'install') {
    if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt = null; state.installable = false; return render(); }
  }
  render();
});

window.addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); deferredPrompt = ev; state.installable = true; render(); });
window.addEventListener('appinstalled', () => { state.installable = false; deferredPrompt = null; render(); });

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}

applyTheme();
render();
