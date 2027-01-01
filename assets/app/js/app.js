// Puts the screens together, draws them again after every change, and says what each button does.
const freshView = () => ({ route: 'sell', order: null, area: 'all', cat: 'all', q: '', bq: '', bill: null, billOpen: false, cartOpen: false, fresh: null, pay: freshPay(), who: null, pin: '', bad: false, busy: false, count: {}, why: '' });
const seed = () => { D = emptyDay(); if (POS.preview) sampleDay(); };
function load() { if (DAY[S.trade]) D = DAY[S.trade]; else { seed(); DAY[S.trade] = D; } A = freshView(); A.route = POS.preview ? homeOf() : 'login'; if (S.floor === 3) A.area = 0; }
const startPage = () => (/[?&]board\b/.test(location.search) && may('board') ? 'board' : D.closed && may('count') ? 'count' : homeOf());

/* ---------- Frame ---------- */
// A page of your own, from custom.js: addPage({ route, name: [en, km], icon, roles: 'cashier manager', draw: () => html }).
const EXTRA = [];
function addPage(x) { PAGES[x.route] = x.draw; if (x.roles) MAY[x.route] = x.roles; EXTRA.push(x); if (A) render(true); }
const LINKS = () => [['tables', 'seat', L('Tables', 'តុ')], ['sell', T().way === 'scan' ? 'scan' : 'cart', T().way === 'tables' ? L('Takeaway', 'ខ្ចប់') : L('Sell', 'លក់')], ['kitchen', 'chef', L('Kitchen', 'ផ្ទះបាយ')], ['board', 'tv', L('Board', 'អេក្រង់លេខ')], ['bills', 'bill', L('Bills', 'វិក្កយបត្រ')], ['close', 'drawer', L('Shift', 'វេន')], ...EXTRA.map((x) => [x.route, x.icon, t(x.name)])].filter(([r]) => may(r));
function frame(body) {
    const o = cur(), on = A.route === 'sell' && o?.table ? 'tables' : ['pay', 'done'].includes(A.route) ? (o?.table || D.bills.find((b) => b.no === A.bill)?.table ? 'tables' : 'sell') : A.route, ready = D.tickets.filter((x) => x.st === 'ready').length, todo = D.tickets.filter((x) => x.st === 'new').length;
    const count = { tables: T().way === 'tables' ? ready : 0, kitchen: todo };
    return `<div class="till"><header class="top">${mark(23)}<strong>${esc(t(T().name))}</strong></header>
    <nav class="menu" aria-label="${L('Main', 'ម៉ឺនុយមេ')}">${LINKS().map(([r, i, n]) => `<button type="button" data-act="go" data-arg="${r}" ${on === r ? 'aria-current="page"' : ''}>${icon(i, 22)}<span>${n}</span>${count[r] ? `<em class="num">${count[r]}</em>` : ''}</button>`).join('')}</nav>
    <div class="state">${POS.preview || Store.on ? '' : `<span class="chip off">${L('Sample', 'គំរូ')}</span>`}${D.offline ? `<span class="chip warn">${icon('offline', 16)}${D.waiting ? L(`${D.waiting} waiting`, `រង់ចាំ ${D.waiting}`) : L('Offline', 'គ្មានអ៊ីនធឺណិត')}</span>` : ''}<strong class="num" data-clock>${clock(new Date())}</strong><button type="button" class="me" data-act="me" aria-label="${L('Account', 'គណនី')}: ${esc(t(who().name))}">${face(who())}<span><b>${esc(t(who().name))}</b><small>${t(ROLE[S.role])}</small></span></button></div>
    <main id="page">${body}</main></div>`;
}
const BARE = ['login', 'board', 'screen'];
let live = { st: 'idle' }, sent = '';
function render(enter = false) {
    const root = $('#root'), html = document.documentElement, keep = Object.fromEntries($$('[data-keep]', root).map((e) => [e.dataset.keep, [e.scrollTop, e.scrollLeft]])), old = Object.fromEntries($$('[data-roll]', root).map((e) => [e.dataset.roll, +e.dataset.value]));
    const had = document.activeElement, mark = had && root.contains(had) && (had.dataset.in ? [`[data-in="${had.dataset.in}"]`, had.selectionStart] : had.dataset.act ? [`[data-act="${had.dataset.act}"][data-arg="${CSS.escape(had.dataset.arg ?? '')}"]`] : null);
    html.lang = S.lang; for (const k of ['look', 'tone', 'mode', 'font', 'motion', 'nav', 'cats', 'menu', 'cart', 'hand', 'touch']) html.dataset[k] = S[k];
    html.dataset.way = T().way; html.classList.toggle('draw', enter === true);
    if (S.view === 'screen') root.innerHTML = screenView(live);
    else {
        if (!A.route || (!BARE.includes(A.route) && !may(A.route))) A.route = homeOf();
        html.dataset.route = A.route;
        const body = PAGES[A.route]();
        root.innerHTML = BARE.includes(A.route) ? (A.route === 'login' ? body : `${body}${btn('home', L('Back to the till', 'ត្រឡប់ទៅម៉ាស៊ីនលក់'), { icon: 'back', kind: 'leave' })}`) : frame(body);
    }
    if (enter === true && $('.room')) { const e = $('.room'); e.scrollLeft = (e.scrollWidth - e.clientWidth) / 2; }
    if (enter !== true) for (const [k, [y, x]] of Object.entries(keep)) { const e = $(`[data-keep="${k}"]`, root); if (e) { e.scrollTop = y; e.scrollLeft = x; } }
    if ($('.lines .is-new')) $('.lines .is-new').scrollIntoView({ block: 'nearest' });
    if (S.view === 'screen') $('.scr-lines')?.scrollTo(0, 1e5);
    if (mark) { const e = $(mark[0], root); e?.focus({ preventScroll: true }); if (mark[1] !== undefined) try { e.setSelectionRange(mark[1], mark[1]); } catch {} }
    for (const e of $$('[data-roll]', root)) if (old[e.dataset.roll] !== undefined && old[e.dataset.roll] !== +e.dataset.value) rollTo(e, old[e.dataset.roll], +e.dataset.value);
    if (SH) drawSheet();
    if (S.view !== 'screen') { const p = JSON.stringify({ live: packet(), set: { lang: S.lang, mode: S.mode } }); if (p !== sent) { sent = p; shout(JSON.parse(p)); } }
}
// The second screen: a frame in the preview, a window of the same browser in a built till.
let glass = null;
const wire = !POS.preview && 'BroadcastChannel' in window ? new BroadcastChannel('pos-screen') : null, home = location.protocol === 'file:' ? '*' : location.origin;
function shout(m) { if (POS.preview) parent.postMessage({ pos: 1, live: m.live }, '*'); else { wire?.postMessage(m); glass?.postMessage({ pos: 1, ...m }, home); } }
function rollTo(e, from, to) {
    if (still()) return;
    const start = performance.now(), go2 = (now) => { const k = Math.min(1, (now - start) / 320), v = from + (to - from) * (1 - (1 - k) ** 3); if (!e.isConnected) return; e.textContent = usd(k === 1 ? to : Math.round(v)); if (k < 1) requestAnimationFrame(go2); };
    e.classList.add('rolled'); requestAnimationFrame(go2);
}
function go(route, more = {}) { Object.assign(A, { q: '', cartOpen: false, bad: false, pin: '' }, more, { route }); if (route === 'pay') A.pay = freshPay(); render(true); $('#page')?.scrollTo?.(0, 0); if (POS.preview) parent.postMessage({ pos: 1, route }, '*'); }

/* ---------- What each button does ---------- */
const lineOf = (k) => cur()?.lines.find((l) => l.k === +k);
function pinKey(k, done) {
    if (A.pin.length > 3) return; // already being checked
    if (k === 'x') A.pin = A.pin.slice(0, -1); else A.pin += k;
    A.bad = false; render();
    if (A.pin.length === 4) setTimeout(() => done(A.pin), 160);
}
const wrong = () => { A.pin = ''; A.bad = true; beep('no'); render(); };
const digit = (k) => {
    const p = A.pay, f = p.field; let v = p[f];
    if (k === 'x') v = v.slice(0, -1); else if (k === '.') { if (f === 'usd' && !v.includes('.')) v = `${v || '0'}.`; } else if (!(f === 'usd' && /\.\d\d$/.test(v)) && v.replace('.', '').length < 8) v = v === '0' ? k : v + k;
    p[f] = v; render();
};
// An order as it is now: after an answer of the server the old object is gone.
const within = (id, f) => { const o = D.orders.find((x) => x.id === id); if (o) { f(o); render(); } };
const begun = (o) => { if (!o?.pays.length) return false; beep('no'); toast(L('Part of it is paid already. Finish the payment first.', 'បានបង់មួយផ្នែកហើយ។ សូមបញ្ចប់ការគិតលុយសិន។'), 'alert'); return true; };
const typedIn = (k) => $(`[data-in="${k}"]`)?.value.trim() ?? '', centsIn = (k) => Math.round(parseFloat(typedIn(k).replace(',', '.')) * 100);
const ACTS = {
    go: (r) => { shut(); if (r === 'sell' && cur()?.table) A.order = null; if (r === 'close') { A.count = {}; A.why = ''; if (D.closed) r = 'count'; } go(r); },
    window: () => { shut(); if (POS.preview) return go('screen'); glass = window.open('?screen', 'pos-screen', 'popup,width=1024,height=700'); if (!glass) toast(L('The browser blocked the window. Allow it for this page.', 'កម្មវិធីរុករកបានបិទផ្ទាំង។ សូមអនុញ្ញាតសម្រាប់ទំព័រនេះ។'), 'alert'); },
    home: (r) => (r ? go(r) : go(homeOf(), { order: null })),
    me: () => openSheet('me'), shut,
    out: () => { shut(); leave(); }, device: async () => { const code = typedIn('device'); if (!code) return; let r; try { r = await ask('device', { code }); } catch { return toast(L('The server does not answer', 'ម៉ាស៊ីនមេមិនឆ្លើយ'), 'offline'); } if (r.status === 419) return ACTS.device(); if (!r.ok) { beep('no'); return toast(esc(t(r.say)), 'alert'); } Store.state = 'start'; pull(true); }, lang: () => { S.lang = km() ? 'en' : 'km'; tell(['lang']); render(); },
    // Sign in
    face: (r) => { A.who = r || null; A.pin = ''; A.bad = false; render(); },
    pin: (k) => pinKey(k, async (v) => {
        if (Store.on) { if (!(await enter(v))) return wrong(); }
        else { const p = Object.values(FOLK).find((x) => x.pin === v && (S.sign === 2 || x.id === A.who)); if (!p || !crew().includes(p)) return wrong(); S.who = p.id; S.role = p.role; tell(['role']); }
        beep(); go(startPage());
    }),
    agree: (k) => pinKey(k, async (v) => {
        let ok;
        if (Store.on) { const r = await ask('approve', { pin: v }).catch(() => ({ say: ['The server does not answer', 'ម៉ាស៊ីនមេមិនឆ្លើយ'] })); if (!r.ok) { if (r.status !== 422) toast(esc(t(r.say)), 'alert'); return wrong(); } ok = r.ok; }
        else if (!Object.values(FOLK).some((p) => p.role === 'manager' && p.pin === v)) return wrong();
        const f = after; after = null; A.pin = ''; shut(); f?.(ok);
    }),
    // Tables
    area: (v) => { A.area = v === 'all' ? v : +v; render(true); },
    table: (code) => { const o = orderAt(code); if (o) return go(o.asked && may('pay') ? 'pay' : 'sell', { order: o.id }); openSheet('seat', { code, n: 2 }); },
    guests: (n) => { SH.n = +n; drawSheet(); },
    start: (code) => { const n = SH.n; shut(); delete D.booked[code]; const o = newOrder({ table: code, guests: n }); push('open', { order: o.id, table: code, guests: n }); go('sell', { order: o.id, cat: 'all' }); },
    free: () => { const o = cur(); D.orders = D.orders.filter((x) => x !== o); push('free', { order: o.id }); toast(L(`Table ${o.table} is free`, `តុ ${o.table} ទំនេរ`), 'check'); go('tables', { order: null }); },
    booking: (code) => openSheet('booking', { code }),
    book: (code) => { const n = typedIn('bname'), at = typedIn('btime') || '19:00', name = n ? [n, n] : ['Guest', 'ភ្ញៀវ']; D.booked[code] = { name, at }; push('book', { table: code, name, at }); shut(); render(); toast(L(`Table ${code} is reserved for ${at}`, `តុ ${code} កក់ម៉ោង ${at}`), 'clock', () => ACTS.unbook(code)); }, unbook: (code) => { delete D.booked[code]; push('unbook', { table: code }); shut(); render(); },
    move: (id) => openSheet('move', { from: +id }),
    moveto: (code) => { const o = D.orders.find((x) => x.id === SH.from), other = orderAt(code), from = o.table; shut(); if (begun(o) || begun(other)) return; push('move', { order: o.id, table: code, join: !!other }); if (other) { other.lines.push(...o.lines); other.guests += o.guests; D.tickets.forEach((x) => { if (x.order === o.id) x.order = other.id; }); D.orders = D.orders.filter((x) => x !== o); A.order = other.id; } else o.table = code; D.tickets.forEach((x) => { if (x.order === (other ?? o).id) x.table = (other ?? o).table; }); render(); toast(other ? L(`Table ${from} joined table ${code}`, `បានបញ្ចូលតុ ${from} ទៅតុ ${code}`) : L(`Moved to table ${code}`, `បានប្ដូរទៅតុ ${code}`)); },
    // Selling
    cat: (v) => { A.cat = v === 'all' ? v : +v; A.q = ''; render(true); }, unfind: () => { A.q = ''; render(); },
    add: (id, el) => add(+id, el.closest('.item, .keys-row button') ?? el),
    trial: () => { const list = T().items.filter((it) => !it.kg && !it.quick && !it.out); scan(D.tried === 3 ? '8850000000017' : list[(D.tried = (D.tried ?? 0) + 1) * 3 % list.length].code); D.tried = D.tried >= 3 && SH?.name === 'unknown' ? 4 : D.tried; },
    qty: (a) => { const [k, d] = a.split(':'), o = cur(), l = lineOf(k), it = item(l.id); if (+d < 0 && begun(o)) return; if (+d > 0 && lacks(it, o.lines.filter((x) => x.id === l.id).reduce((s, x) => s + x.qty, 1))) { beep('no'); return toast(L('No more in stock', 'អស់ពីស្តុកហើយ'), 'alert'); } l.qty += +d; if (l.qty < 1) ACTS.remove(k); else { push('line', lineData(o, l)); render(); } },
    remove: (k) => { const o = cur(); if (begun(o)) return; const i = o.lines.findIndex((l) => l.k === +k), [l] = o.lines.splice(i, 1); l.qty = Math.max(1, l.qty); push('unline', { order: o.id, k: l.k }); shut(); render(); toast(L(`${esc(t(item(l.id).name))} removed`, `បានលុប ${esc(t(item(l.id).name))}`), 'trash', () => within(o.id, (x) => { x.lines.splice(i, 0, l); push('line', lineData(x, l)); })); },
    edit: (k) => { const l = lineOf(k), it = item(l.id); if (l.sent) return openSheet('sentline', { line: l.k }); if (l.kg) return openSheet('weigh', { id: l.id, g: String(Math.round(l.kg * 1000)), line: l.k }); openSheet('choose', { id: it.id, pick: structuredClone(l.pick), qty: l.qty, note: l.note, line: l.k }); },
    opt: (a) => { const [g, i] = a.split(':'), list = SH.pick[g]; SH.pick[g] = G[g].one ? [+i] : list.includes(+i) ? list.filter((x) => x !== +i) : [...list, +i].sort(); drawSheet(); },
    jot: (v) => { SH.note = SH.note === v ? '' : v; drawSheet(); }, many: (a) => { SH.qty = Math.max(1, SH.qty + +a.split(':')[1]); drawSheet(); },
    put: () => { const x = SH, it = item(x.id), left = stockOf(it), others = cur()?.lines.filter((l) => l.id === x.id && l.k !== x.line).reduce((s, l) => s + l.qty, 0) ?? 0; if (x.line !== undefined && begun(cur())) return; if (lacks(it, x.qty + others)) { beep('no'); return toast(it.out ? L('Sold out', 'អស់') : L(`Only ${left} in stock`, `នៅសល់តែ ${left}`), 'alert'); } const start = spot($('.choose-pic .pic')); shut(); if (x.line !== undefined) { const l = lineOf(x.line); Object.assign(l, { pick: x.pick, note: x.note, qty: x.qty, price: priceOf(it, x.pick) }); push('line', lineData(cur(), l)); } else { addLine(need(), mk(x.id, x.qty, x.pick, { note: x.note })); beep(); } render(); if (x.line === undefined) fly(start, it); },
    gram: (k) => { SH.g = k === 'x' ? SH.g.slice(0, -1) : (SH.g + k).replace(/^0+/, '').slice(0, 5); drawSheet(); }, onscale: () => { SH.g = String(200 + Math.floor(Math.random() * 1600)); beep(); drawSheet(); },
    weighed: () => { const x = SH, start = spot($('.scale .pic')); shut(); const kg = +x.g / 1000; if (x.line !== undefined) { if (begun(cur())) return; lineOf(x.line).kg = kg; push('line', lineData(cur(), lineOf(x.line))); } else addLine(need(), { ...mk(x.id), kg }); beep(); render(); if (x.line === undefined) fly(start, item(x.id)); },
    why: (i) => { SH.why = +i; drawSheet(); }, cancelsent: () => { const k = SH.line, why = SH.why; if (begun(cur())) return; manager(L('Cancel a dish the kitchen already has.', 'លុបម្ហូបដែលផ្ទះបាយបានទទួលហើយ។'), (ok) => { const o = cur(), l = lineOf(k); if (!l) return; push('void', { order: o.id, k, why: WHY[why][0], ok }); o.lines = o.lines.filter((x) => x !== l); D.tickets.forEach((x) => { x.lines = x.lines.filter((y) => y.k !== k); }); D.tickets = D.tickets.filter((x) => x.lines.length); shut(); render(); toast(L(`${esc(t(item(l.id).name))} cancelled`, `បានលុប ${esc(t(item(l.id).name))}`), 'trash'); }); },
    newitem: (code) => { const name = typedIn('uname').slice(0, 80), cents = centsIn('uprice'); if (!name || !(cents > 0)) { beep('no'); return toast(L('Write a name and a price', 'សូមសរសេរឈ្មោះ និងតម្លៃ'), 'alert'); } const it = { id: uid(), cat: 0, name: [name, name], price: cents, pic: ['bag', '#8b98a8'], opts: [], code }; D.own.push(it); push('product', { id: it.id, code, name, price: cents }); shut(); add(it.id); },
    to: (v) => { const o = need(); o.to = v; push('where', { order: o.id, to: v }); render(); }, cartopen: () => { A.cartOpen = !A.cartOpen; render(); },
    hold: () => { const o = cur(); if (begun(o)) return; o.held = true; o.at = new Date(); push('hold', { order: o.id, held: true }); draft(null); A.order = null; A.cartOpen = false; render(); toast(L(`${titleOf(o)} is on hold`, `បានទុក ${titleOf(o)}`), 'pause'); },
    held: () => openSheet('held'), resume: (id) => { const now = cur(); if (now?.lines.length && !now.table) { now.held = true; push('hold', { order: now.id, held: true }); } const o = D.orders.find((x) => x.id === +id); if (!o) return shut(); o.held = false; push('hold', { order: o.id, held: false }); draft(o.id); A.order = null; shut(); render(); },
    drop: () => { const o = cur(), old = o.lines; if (begun(o)) return; o.lines = []; o.off = null; push('empty', { order: o.id }); A.cartOpen = false; render(); toast(L('Order emptied', 'បានលុបកុម្ម៉ង់'), 'trash', () => within(o.id, (x) => { x.lines = old; old.forEach((l) => push('line', lineData(x, l))); })); },
    send: () => { const o = cur(), ticket = sendToKitchen(o); if (!ticket) return; push('send', { order: o.id, ticket }); beep('bell'); render(); toast(L(`${titleOf(o)}: sent to the kitchen`, `${titleOf(o)}៖ បានផ្ញើទៅផ្ទះបាយ`), 'chef'); }, ask: () => { cur().asked = true; push('ask', { order: cur().id }); toast(L('The cashier sees it now', 'អ្នកគិតលុយឃើញហើយ'), 'bill'); go('tables', { order: null }); },
    // Paying
    pay: () => go('pay', { order: cur().id }), how: (k) => { A.pay.how = k; A.pay.step = 2; render(); }, how2: (k) => { A.pay.how = k; A.pay.step = 2; render(); }, paystep: () => { A.pay.step = 1; A.pay.usd = ''; A.pay.khr = ''; render(); },
    field: (k) => { A.pay.field = k; render(); }, digit, fast: (a) => { const [f, v] = a.split(':'); A.pay.field = f; A.pay.usd = f === 'usd' ? (v / 100).toFixed(2).replace(/\.00$/, '') : ''; A.pay.khr = f === 'khr' ? v : ''; render(); }, oncash: (a) => { if (A.busy) return; ACTS.fast(a); A.pay.how = 'cash'; settle('cash'); },
    give: (v) => { A.pay.give = v; render(); }, paid: (how) => settle(how), discount: () => openSheet('discount'), share: () => openSheet('share'),
    off: (a) => { const [k, v] = a.split(':'), id = cur().id, off = +v ? { [k]: +v } : null; if (begun(cur())) return; const set = (ok) => { shut(); within(id, (o) => { o.off = off; push('off', { order: id, ...off, ok }); }); }, much = offOf({ ...cur(), off }) * 100 > subOf(cur()) * POS.maxOff; if (much) manager(k === 'pct' ? L(`Discount of ${v}%`, `បញ្ចុះតម្លៃ ${v}%`) : L(`Discount of ${usd(+v)}`, `បញ្ចុះតម្លៃ ${usd(+v)}`), set); else set(); },
    parts: (n) => { A.pay.parts = +n; A.pay.pick = null; A.pay.usd = A.pay.khr = ''; render(); }, pickline: (k) => { const p = A.pay, list = p.pick ?? []; p.parts = 0; p.pick = list.includes(+k) ? list.filter((x) => x !== +k) : [...list, +k]; if (!p.pick.length) p.pick = null; p.usd = p.khr = ''; render(); },
    print: (no) => openSheet('print', { no: +no }), printnow: (no) => { $('#print').innerHTML = paper(D.bills.find((b) => b.no === +no)); window.print(); },
    // Shift, kitchen, bills, device
    count: (a) => { const [k, d] = a.split(':'); A.count[k] = Math.max(0, (A.count[k] ?? 0) + +d); render(); }, aslast: () => { A.count = { ...D.before?.count }; render(); },
    openshift: () => { const c = counted(); push('opened', { ...c, count: A.count }); Object.assign(D, { box: c, took: { cash: 0, qr: 0, card: 0 }, opened: new Date(), closed: false, bills: [] }); A.count = {}; toast(L('Shift is open. Good luck!', 'បានបើកវេន។ សូមឱ្យលក់ដាច់!'), 'check'); go(homeOf()); },
    closeshift: async () => { if (A.busy) return; const c = counted(), count = A.count; if (Store.on) { A.busy = true; const r = await push('closed', { ...c, count, why: A.why.slice(0, 200) }); A.busy = false; if (!r.ok) return; } D.closed = true; D.before = { ...c, count }; shut(); toast(L('Shift closed', 'បានបិទវេន'), 'lock'); A.count = {}; A.why = ''; leave(); },
    cooked: (a) => { const [id, k] = a.split(':').map(Number), x = D.tickets.find((y) => y.id === id), on = !x.done.includes(k); x.done = on ? [...x.done, k] : x.done.filter((y) => y !== k); push('cook', { ticket: id, k, on }); render(); },
    bump: (id) => { const x = D.tickets.find((y) => y.id === +id); if (!NEXT[x.st]) return; push('bump', { ticket: x.id, to: NEXT[x.st][0] }); x.st = NEXT[x.st][0]; if (x.st === 'ready') beep('bell'); render(); },
    seebill: (no) => { A.bill = +no; A.billOpen = true; render(); }, billback: () => { A.billOpen = false; render(); },
    refund: (no) => {
        const b = D.bills.find((x) => x.no === +no); if (D.closed) return toast(L('Open a shift first', 'សូមបើកវេនសិន'), 'alert');
        manager(L(`Give back ${usd(b.total)} for bill ${b.no}.`, `សង ${usd(b.total)} សម្រាប់វិក្កយបត្រ ${b.no}។`), async (ok) => {
            if (Store.on) { const r = await push('refund', { bill: b.no, ok }); if (!r.ok) return; }
            else {
                const cash = b.pays.filter((p) => p.how === 'cash').reduce((s, p) => s + p.cents, 0), g = giveBack({ c: cash }, 'mix');
                b.refund = true; b.pays.forEach((p) => { D.took[p.how] -= p.cents; }); D.box.usd -= g.usd; D.box.khr -= g.khr;
                b.lines.forEach((l) => { if (!l.kg && item(l.id).stock != null) D.sold[l.id] = (D.sold[l.id] ?? 0) - l.qty; }); // goods come back on the shelf
            }
            render(); toast(L(`Bill ${b.no} refunded: give back ${usd(b.total)}`, `បានសងវិក្កយបត្រ ${b.no}៖ ប្រគល់ ${usd(b.total)}`), 'refresh');
        });
    },
    good: (id) => openSheet('good', { id: +id, out: !!item(+id).out }), goodout: () => { SH.out = !SH.out; drawSheet(); },
    savegood: (id) => {
        const it = item(+id), price = centsIn('gprice'), left = typedIn('gstock'), own = D.own.includes(it), name = own ? typedIn('gname') : '';
        if (!(price >= 0) || (left && !/^-?\d{1,7}$/.test(left)) || (own && !name)) { beep('no'); return toast(L('Look at the numbers again', 'សូមពិនិត្យលេខម្ដងទៀត'), 'alert'); }
        const same = left === String(stockOf(it) ?? ''), stock = it.kg || left === '' ? null : +left; Object.assign(it, { price, out: SH.out }); it.stock = stock === null ? undefined : stock + (D.sold[it.id] ?? 0); if (own) it.name = [name, name];
        push('goods', { id: it.id, price, ...(!same && { stock }), out: !!SH.out, ...(own && { name }) }); shut(); render(); toast(L('Saved', 'បានរក្សាទុក'));
    },
    set: (a) => { const [k, v] = a.split(':'); S[k] = k === 'roll' ? +v : v; tell([k]); render(); },
    flip: (k) => { if (k === 'sound') { S.sound = S.sound === 'on' ? 'off' : 'on'; tell(['sound']); beep(); } else { D.offline = !D.offline; if (!D.offline && D.waiting) { toast(L(`${D.waiting} sales sent`, `បានផ្ញើការលក់ ${D.waiting}`)); D.waiting = 0; } } render(); },
};
function tell(keys) {
    if (POS.preview) return parent.postMessage({ pos: 1, set: Object.fromEntries(keys.map((k) => [k, S[k]])) }, '*');
    try { localStorage.setItem('pos-device', JSON.stringify(Object.fromEntries(KEPT.map((k) => [k, S[k]])))); } catch {}
}

document.body.insertAdjacentHTML('beforeend', '<div id="root"></div><dialog id="sheet"></dialog><div id="toasts" popover="manual"></div><div id="print" aria-hidden="true"></div>');
const act = (el) => { if (el.disabled) return; ACTS[el.dataset.act]?.(el.dataset.arg ?? '', el); };
document.addEventListener('click', (e) => { const el = e.target.closest('[data-act]'); if (el) act(el); else if (e.target.id === 'sheet') shut(); });
$('#sheet').addEventListener('close', () => { if (!$('#sheet').open) SH = null; });
// Messages must be above an open sheet, so they live in the top layer.
new MutationObserver(() => { const b = $('#toasts'); try { if (b.children.length) { b.hidePopover(); b.showPopover(); } else b.hidePopover(); } catch {} }).observe($('#toasts'), { childList: true });
document.addEventListener('input', (e) => {
    const k = e.target.dataset.in, v = e.target.value;
    if (k === 'q' || k === 'bq') { A[k] = v; render(); if (k === 'bq') findBill(v); } else if (k === 'note') SH.note = v; else if (k === 'why') A.why = v;
});
// A barcode scanner is a keyboard that types very fast and ends with Enter.
let fast = '', lastKey = 0;
document.addEventListener('keydown', (e) => {
    const el = e.target, typing = el.matches?.('input'), spot = el.closest?.('g[data-act]');
    if (spot && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return act(spot); }
    if (S.view === 'screen' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (typing && e.key === 'Enter' && el.dataset.in === 'device') return ACTS.device();
    if (A.route === 'sell' && !SH) {
        if (e.key === 'Enter' && typing && el.dataset.in === 'q') { if (!scan(el.value) && found().length === 1) { const id = found()[0].id; A.q = ''; add(id); } return; }
        if (!typing) { const now = performance.now(); if (now - lastKey > 60) fast = ''; lastKey = now; if (/^[\w-]$/.test(e.key)) fast += e.key; else if (e.key === 'Enter' && fast.length >= 4) { e.preventDefault(); scan(fast); fast = ''; } }
        return;
    }
    if (typing) return;
    const key = /^\d$/.test(e.key) ? e.key : e.key === 'Backspace' ? 'x' : e.key === '.' ? '.' : null;
    if (SH?.name === 'manager' && key && key !== '.') return ACTS.agree(key);
    if (SH?.name === 'weigh' && key && key !== '.') return ACTS.gram(key);
    if (SH) return;
    if (A.route === 'login' && key && key !== '.' && (S.sign === 2 || A.who)) ACTS.pin(key);
    if (A.route === 'pay' && A.pay.how === 'cash' && (S.pay === 1 || A.pay.step === 2)) { if (key) digit(key); else if (e.key === 'Enter' && !el.closest('button') && (got().c || got().r)) settle('cash'); }
});
setInterval(() => { $$('[data-clock]').forEach((e) => { e.textContent = clock(new Date()); }); }, 5000);
setInterval(() => { if (S.view === 'till' && ['tables', 'kitchen'].includes(A.route) && !SH) render(); }, 30000);
let wide = isPhone();
addEventListener('resize', () => { if (wide !== isPhone()) { wide = isPhone(); render(); } });

/* ---------- The panel of the preview talks to this page ---------- */
if (POS.preview) addEventListener('message', ({ data: m, source }) => {
    if (!m?.pos || source === window) return; // opened alone, this page hears itself
    if (m.state) { const trade = S.trade, floor = S.floor; Object.assign(S, m.state); if (trade !== S.trade || !D) { shut(); load(); } else if (floor !== S.floor) A.area = S.floor === 3 ? (A.area === 'all' ? 0 : A.area) : 'all'; if (!m.route) render(!!m.replay || trade !== S.trade); }
    if (m.live) { const was = live.st; live = m.live; render(was !== live.st); }
    if (m.route) visit(m.route, m.empty);
    if (m.replay && !m.state) render(true);
    // Presses one simple product, so the chosen flight is seen at once.
    if (m.tryfly) setTimeout(() => $$('.item').find((x) => { const it = item(+x.dataset.arg); return it && !it.opts?.length && !it.kg && !lacks(it, 1 + (cur()?.lines.find((l) => l.id === it.id)?.qty ?? 0)); })?.click(), 500);
});
// Opens a screen for the panel. A screen needs somebody who may see it and an order to show.
function visit(route) {
    shut();
    if (!has(route)) route = homeOf();
    if (MAY[route] && !MAY[route].includes(S.role)) { S.role = MAY[route].split(' ')[0]; tell(['role']); }
    const o = cur();
    if (['pay', 'screen'].includes(route) && !o?.lines.length) A.order = (D.orders.find((x) => x.table && x.lines.length && x.lines.every((l) => l.sent)) ?? D.orders.find((x) => x.lines.length) ?? (() => { const n = newOrder(); n.lines = [mk(1, 2)]; return n; })()).id;
    if (route === 'sell' && T().way === 'tables' && !o) A.order = orderAt('3')?.id ?? null;
    if (route === 'done' && !A.bill) A.bill = D.bills[0].no;
    if (['close', 'count'].includes(route)) A.count = {};
    if (route === 'login') A.who = S.sign === 1 ? who().id ?? null : null;
    go(route, { order: A.order });
}
/* ---------- A built till: the second window, then the first page ---------- */
const hear = (m) => {
    if (m.hello && S.view === 'till') shout(JSON.parse(sent)); // the second screen was just opened
    if (m.live && S.view === 'screen') { const was = live.st; live = m.live; Object.assign(S, m.set); render(was !== live.st); }
};
load(); render(true);
if (POS.preview) parent.postMessage({ pos: 1, ready: 1 }, '*');
else {
    if (wire) wire.onmessage = ({ data }) => hear(data);
    addEventListener('message', ({ data, source, origin }) => { if (data?.pos && (source === glass || source === opener) && source && (origin === location.origin || location.protocol === 'file:')) hear(data); });
    if (S.view === 'screen') { wire?.postMessage({ hello: 1 }); opener?.postMessage({ pos: 1, hello: 1 }, home); }
    connect();
}
