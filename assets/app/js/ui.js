// Language, money, orders and the small parts every screen uses.
const $ = (s, at = document) => at.querySelector(s), $$ = (s, at = document) => [...at.querySelectorAll(s)];
let S = { trade: 'restaurant', look: 'warm', tone: 'clay', mode: 'light', font: 'clear', motion: 'lively', fly: 'picture', lang: 'en', role: 'cashier', nav: 1, sign: 1, floor: 1, cats: 1, menu: 1, cart: 1, pay: 1, kitchen: 1, screen: 1, paper: 1, hand: 'right', touch: 'normal', view: 'till', sound: 'on', photos: 'real', roll: 80, who: '' };
const KEPT = ['lang', 'mode', 'hand', 'touch', 'sound', 'roll']; // what one device remembers for itself
if (!POS.preview) {
    Object.assign(S, POS.choices, { trade: Object.keys(TRADES)[0], lang: POS.langs[0], view: /[?&]screen\b/.test(location.search) ? 'screen' : 'till' });
    try { const mine = JSON.parse(localStorage.getItem('pos-device') ?? '{}'); for (const k of KEPT) if (k in mine) S[k] = mine[k]; } catch {}
    if (!POS.langs.includes(S.lang)) S.lang = POS.langs[0];
}
let A, D;
const DAY = {}; // the working day of each sample business
const T = () => TRADES[S.trade];
const km = () => S.lang === 'km', L = (en, kh) => (km() ? kh : en), t = (p) => (typeof p === 'string' ? p : p[km() ? 1 : 0]);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const still = () => S.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const isPhone = () => innerWidth <= (innerHeight <= 520 ? 640 : 760);

/* ---------- Money: whole cents and whole riel ---------- */
const SIGN = POS.sign, TWO = RATE > 0; // TWO: dollars and riel. With a rate of 0 the till knows one currency only.
const usd = (c) => `${c < 0 ? '−' : ''}${SIGN}${(Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
const toRiel = (c) => Math.round((c * RATE) / 10000) * 100; // to the nearest 100 riel, the smallest note
const riel = (r) => `${r < 0 ? '−' : ''}${Math.abs(r).toLocaleString('en-US')}៛`;
const roll = (key, c, tag = 'b') => `<${tag} class="num" data-roll="${key}" data-value="${c}">${usd(c)}</${tag}>`;

/* ---------- Time ---------- */
const two = (n) => String(n).padStart(2, '0'), clock = (d) => `${two(d.getHours())}:${two(d.getMinutes())}`;
const since = (d) => Math.max(0, Math.floor((Date.now() - d) / 60000)), back = (min) => new Date(Date.now() - min * 60000);
const minutes = (n) => L(`${n} min`, `${n} នាទី`);
const DAYS = [['Sunday', 'អាទិត្យ'], ['Monday', 'ចន្ទ'], ['Tuesday', 'អង្គារ'], ['Wednesday', 'ពុធ'], ['Thursday', 'ព្រហស្បតិ៍'], ['Friday', 'សុក្រ'], ['Saturday', 'សៅរ៍']];
const MONTHS = [['January', 'មករា'], ['February', 'កុម្ភៈ'], ['March', 'មីនា'], ['April', 'មេសា'], ['May', 'ឧសភា'], ['June', 'មិថុនា'], ['July', 'កក្កដា'], ['August', 'សីហា'], ['September', 'កញ្ញា'], ['October', 'តុលា'], ['November', 'វិច្ឆិកា'], ['December', 'ធ្នូ']];
const longDay = (d) => L(`${DAYS[d.getDay()][0]}, ${d.getDate()} ${MONTHS[d.getMonth()][0]}`, `ថ្ងៃ${DAYS[d.getDay()][1]} ទី ${d.getDate()} ${MONTHS[d.getMonth()][1]}`);

/* ---------- Orders ---------- */
let lastId = 0;
const uid = () => (lastId = Math.max(lastId + 1, Date.now() * 4096 + Math.floor(Math.random() * 4096))); // two devices never make the same number
const item = (id) => T().items.find((x) => x.id === id) ?? D.own.find((x) => x.id === id) ?? { id, cat: 0, name: ['Old product', 'ទំនិញចាស់'], price: 0, pic: ['bag', '#8b98a8'], opts: [], code: '', out: true };
const stockOf = (it) => (it.stock == null ? null : it.stock - (D.sold[it.id] ?? 0));
const lacks = (it, n) => { const left = stockOf(it); return !!it.out || !!it.hide || (left !== null && POS.stockBlocks && n > left); };
const firstPick = (it) => Object.fromEntries((it.opts ?? []).map((g) => [g, G[g].one ? [G[g].first ?? 0] : []]));
const priceOf = (it, pick) => it.price + Object.entries(pick).reduce((a, [g, list]) => a + list.reduce((b, i) => b + G[g].list[i][1], 0), 0);
// Only what is different from the usual is written, but the size always.
const words = (l) => (l.said ? l.said.map(t) : Object.entries(l.pick ?? {}).flatMap(([g, list]) => (!G[g] ? [] : list.filter((i) => G[g].list[i] && !(G[g].quiet && i === (G[g].first ?? 0))).map((i) => (G[g].label ? `${t(G[g].name)}: ` : '') + t(G[g].list[i][0]))))).concat(l.kg ? [`${l.kg.toFixed(3)} kg × ${usd(l.price ?? item(l.id).price)}`] : []);
const lineSum = (l) => (l.kg ? Math.round((Math.round(l.kg * 1000) * l.price) / 1000) : l.qty * l.price);
const subOf = (o) => o.lines.reduce((a, l) => a + lineSum(l), 0);
const offOf = (o) => (!o.off ? 0 : o.off.pct ? Math.round((subOf(o) * o.off.pct) / 100) : Math.min(o.off.cents, subOf(o)));
const dueOf = (o) => subOf(o) - offOf(o), leftOf = (o) => dueOf(o) - o.pays.reduce((a, p) => a + p.cents, 0);
const taxOf = (cents) => Math.round((cents * T().tax) / (100 + T().tax)); // the tax is inside the price
const countOf = (o) => o.lines.reduce((a, l) => a + (l.kg ? 1 : l.qty), 0);
const unsent = (o) => o.lines.filter((l) => !l.sent);
const newOrder = (more = {}) => { const o = { id: uid(), no: ++D.no, table: null, to: 'here', guests: 0, lines: [], pays: [], off: null, at: new Date(), held: false, asked: false, by: S.role, ...more }; D.orders.push(o); return o; };
// The order on the screen: that of a table, or the one now at the counter.
const cur = () => D.orders.find((o) => o.id === A.order) ?? D.orders.find((o) => o.id === (D.draft ?? -1)) ?? null;
const need = () => { const o = cur(); if (o) return o; const n = newOrder(); draft(n.id); push('open', { order: n.id, to: n.to }); return n; };
const draft = (id) => { D.draft = id; if (Store.on) try { localStorage.setItem('pos-order', id ?? ''); } catch {} };
const titleOf = (o) => (o.table ? L(`Table ${o.table}`, `តុ ${o.table}`) : `${L('Order', 'លេខ')} ${o.no}`);
const mk = (id, qty = 1, pick = {}, more = {}) => { const it = item(id), p = { ...firstPick(it), ...pick }; return { k: uid(), id, qty, pick: p, price: priceOf(it, p), note: '', sent: false, ...more }; };

/* ---------- People ---------- */
Object.entries(FOLK).forEach(([id, p]) => { p.id = id; });
const who = () => (FOLK[S.who]?.role === S.role ? FOLK[S.who] : Object.values(FOLK).find((p) => p.role === S.role)) ?? { name: ['', ''], role: S.role };
const ROLE = { cashier: ['Cashier', 'អ្នកគិតលុយ'], waiter: ['Waiter', 'អ្នករត់តុ'], kitchen: ['Kitchen', 'ផ្ទះបាយ'], manager: ['Manager', 'អ្នកគ្រប់គ្រង'] };
const MAY = { tables: 'cashier waiter manager', sell: 'cashier waiter manager', pay: 'cashier manager', done: 'cashier manager', bills: 'cashier manager', count: 'cashier manager', close: 'cashier manager', kitchen: 'kitchen manager', board: 'kitchen cashier waiter manager', screen: 'cashier manager', goods: 'manager', settings: 'cashier waiter kitchen manager' };
const has = (route) => (route === 'tables' ? T().way === 'tables' : ['kitchen', 'board'].includes(route) ? !!T().kitchen : true);
const may = (route) => has(route) && (!MAY[route] || MAY[route].includes(S.role));
const homeOf = () => (S.role === 'kitchen' ? (T().kitchen ? 'kitchen' : 'settings') : T().way === 'tables' ? 'tables' : 'sell');
const crew = () => Object.values(FOLK).filter((p) => T().kitchen || p.role !== 'kitchen').filter((p) => T().way === 'tables' || p.role !== 'waiter');
const HUES = ['--c0', '--c1', '--c2', '--c3'];
const face = (p, big = '') => `<span class="face ${big}" style="--h:var(${HUES[Math.max(0, Object.values(FOLK).indexOf(p)) % 4]})" aria-hidden="true">${esc(km() ? p.name[1].trim().split(/\s+/).pop()[0] ?? '' : p.name[0].trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join(''))}</span>`;
const mark = (n) => (POS.logo ? `<span class="logo has-pic"><img src="${esc(POS.logo)}" alt=""></span>` : `<span class="logo">${icon(T().icon, n)}</span>`);

/* ---------- Parts ---------- */
const btn = (act, label, { icon: i, kind = '', arg = '', only = false, extra = '' } = {}) => `<button type="button" class="btn ${kind}${only ? ' only' : ''}" data-act="${act}" ${arg !== '' ? `data-arg="${esc(arg)}"` : ''} ${only ? `aria-label="${esc(label)}" title="${esc(label)}"` : ''} ${extra}>${i ? icon(i, 20) : ''}${only ? '' : `<span>${label}</span>`}</button>`;
const seg = (act, now, list, label, cls = '') => `<div class="seg ${cls}" role="group" aria-label="${esc(label)}">${list.map(([v, text, i]) => `<button type="button" data-act="${act}" data-arg="${v}" aria-pressed="${String(now) === String(v)}">${i ? icon(i, 19) : ''}<span>${text}</span></button>`).join('')}</div>`;
const empty = (i, title, text, more = '') => `<div class="empty"><span>${icon(i, 30)}</span><h3>${title}</h3><p>${text}</p>${more}</div>`;
const pad = (act, dot = '') => `<div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, dot, 0, 'x'].map((k) => (k === '' ? '<i></i>' : `<button type="button" data-act="${act}" data-arg="${k}" ${k === 'x' ? `aria-label="${L('Delete', 'លុប')}"` : ''}>${k === 'x' ? icon('erase', 26) : k}</button>`)).join('')}</div>`;
const step = (act, n, arg, least = 0) => `<span class="step"><button type="button" data-act="${act}" data-arg="${arg}:-1" aria-label="${L('Less', 'បន្ថយ')}" ${n <= least ? 'disabled' : ''}>${icon(n === 1 && least === 0 ? 'trash' : 'minus', 19)}</button><b class="num">${n}</b><button type="button" data-act="${act}" data-arg="${arg}:1" aria-label="${L('More', 'បន្ថែម')}">${icon('plus', 19)}</button></span>`;

/* ---------- Messages, sheets and sound ---------- */
function toast(text, i = 'check', undo) {
    const el = document.createElement('div');
    el.className = 'toast'; el.setAttribute('role', 'status');
    el.innerHTML = `${icon(i, 20)}<span>${text}</span>${undo ? `<button type="button">${L('Undo', 'ត្រឡប់វិញ')}</button>` : ''}`;
    if (undo) el.lastChild.onclick = () => { undo(); el.remove(); };
    $$('#toasts .toast').forEach((x) => x.remove());
    $('#toasts').append(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 250); }, undo ? 6000 : 2600);
}
// One sheet at a time. Its content comes from SHEETS[name], so it is drawn again whenever something changes.
const SHEETS = {};
let SH = null;
const sheetBox = (title, body, foot = '', cls = '') => `<div class="sheet-in ${cls}"><header><h2>${title}</h2>${btn('shut', L('Close', 'បិទ'), { icon: 'x', only: true, kind: 'quiet' })}</header><div class="sheet-body" data-keep="sheet">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</div>`;
function openSheet(name, data = {}) { SH = { name, ...data }; const d = $('#sheet'); d.innerHTML = ''; drawSheet(); if (!d.open) d.showModal(); $('.sheet-body', d)?.scrollTo(0, 0); }
function drawSheet() { const d = $('#sheet'); if (!SH) return; const y = $('.sheet-body', d)?.scrollTop, f = $('input:focus', d) && [$('input:focus', d).dataset.in, $('input:focus', d).selectionStart]; const typed = $$('input[data-in]:not([data-in="note"])', d).map((e) => [e.dataset.in, e.value]); d.className = `s-${SH.name}`; d.innerHTML = SHEETS[SH.name](SH); for (const [k, v] of typed) { const e = $(`[data-in="${k}"]`, d); if (e) e.value = v; } if (y) $('.sheet-body', d).scrollTop = y; if (f?.[0]) { const i = $(`[data-in="${f[0]}"]`, d); i?.focus(); try { i.setSelectionRange(f[1], f[1]); } catch {} } }
function shut() { SH = null; const d = $('#sheet'); if (d.open) d.close(); }
let ear = null;
function beep(kind = 'ok') {
    if (S.sound !== 'on') return;
    try {
        ear ??= new AudioContext();
        for (const [f, at, long] of { ok: [[1180, 0, 0.07]], no: [[260, 0, 0.16], [200, 0.17, 0.2]], paid: [[784, 0, 0.1], [1047, 0.1, 0.1], [1319, 0.2, 0.22]], bell: [[1568, 0, 0.35], [1245, 0.18, 0.4]] }[kind]) {
            const o = ear.createOscillator(), g = ear.createGain(), s = ear.currentTime + at;
            o.frequency.value = f; g.gain.setValueAtTime(0.05, s); g.gain.exponentialRampToValueAtTime(0.0001, s + long);
            o.connect(g).connect(ear.destination); o.start(s); o.stop(s + long);
        }
    } catch {}
}
