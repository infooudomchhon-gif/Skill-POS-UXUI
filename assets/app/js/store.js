// The day in memory, and the line to the server. Without an address in POS.api nothing is sent and nothing is kept.
// The page shows a change at once and sends it; the server answers with the truth, and the truth always wins.
const emptyDay = () => ({ no: 0, billNo: 0, orders: [], draft: null, tickets: [], bills: [], own: [], sold: {}, booked: {}, box: { usd: 0, khr: 0 }, took: { cash: 0, qr: 0, card: 0 }, opened: new Date(), closed: true, before: null, offline: false, waiting: 0 });
const Store = { on: !!POS.api, state: 'start', token: '', rev: -1, queue: [], busy: false, old: [] };

async function ask(what, body, more = '') {
    const r = await fetch(`${POS.api}${POS.api.includes('?') ? '&' : '?'}do=${what}${more}`, { method: body ? 'POST' : 'GET', credentials: 'same-origin', headers: { 'X-CSRF-TOKEN': Store.token, ...(body && { 'Content-Type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }), signal: AbortSignal.timeout(15000) });
    const j = await r.json(); // no JSON is no answer: a proxy or a broken line
    if (j.token) Store.token = j.token;
    return { status: r.status, ...j };
}
// Every change goes through here, in order, one after the other. The key makes sure a repeated change is done once.
function push(does, data) {
    if (!Store.on) return Promise.resolve({ ok: true });
    return new Promise((done) => { Store.queue.push({ key: [...crypto.getRandomValues(new Uint8Array(12))].map((n) => n.toString(16).padStart(2, '0')).join(''), do: does, ...data, done }); if (D) D.waiting = Store.queue.length; setTimeout(flush, 0); });
}
async function flush() {
    if (Store.busy || !Store.queue.length || Store.state !== 'in') return;
    Store.busy = true;
    const list = Store.queue.slice(0, 40);
    let r;
    try { r = await ask('save', { changes: list.map(({ done, ...c }) => c) }); } catch { Store.busy = false; lost(true); setTimeout(flush, 3000); return; }
    Store.busy = false; lost(false);
    if (r.status === 419 && !Store.again) { Store.again = true; return flush(); } // the answer brought a new token
    Store.again = false;
    if (closedOut(r)) return;
    const n = r.done ?? 0, finished = Store.queue.splice(0, n), refused = r.say ? Store.queue.splice(0) : [];
    D.waiting = Store.queue.length;
    if (r.say) { beep('no'); toast(esc(t(r.say)), 'alert'); shut(); }
    if (r.data && !Store.queue.length) take(r.data, !!r.say); else if (r.say) pull(true);
    finished.forEach((c, i) => c.done({ ok: true, out: r.out?.[i] ?? {} })); refused.forEach((c) => c.done({ ok: false }));
    if (Store.queue.length) flush();
}
function lost(yes) { if (Store.state !== 'in') { if (yes && Store.state === 'start') { Store.state = 'lost'; render(); } return; } if (D.offline !== yes) { D.offline = yes; render(); } }
// Signed out on the server, or a device nobody let in: back to the first page.
function closedOut(r) {
    if (!r.device && r.status !== 401) return false;
    Store.queue.splice(0).forEach((c) => c.done({ ok: false }));
    Store.state = r.device ? 'device' : 'out'; Store.rev = -1; Store.old = [];
    for (const k of Object.keys(FOLK)) delete FOLK[k];
    (r.faces ?? []).forEach((p) => { FOLK[p.id] = { ...p, id: String(p.id) }; });
    D = emptyDay(); shut(); A = { ...freshView(), route: 'login' }; render(true);
    return true;
}
async function pull(all = false) {
    if (Store.busy || (Store.queue.length && !all)) return;
    let r; try { r = await ask('data', null, all ? '' : `&rev=${Store.rev}`); } catch { return lost(true); }
    if (closedOut(r)) return;
    if (r.say) return;
    const first = Store.state !== 'in', begin = ['start', 'lost'].includes(Store.state); Store.state = 'in'; lost(false);
    if (r.data && !Store.queue.length && !Store.busy) take(r.data, first);
    if (begin && A.route === 'login') go(startPage());
}
// The server's picture of the day becomes ours.
function take(x, draw = false) {
    if (x.rev === Store.rev && !draw) return;
    const was = D, at = (o, ...keys) => { for (const k of keys) if (o[k]) o[k] = new Date(o[k]); return o; };
    Store.rev = x.rev;
    D = { ...emptyDay(), ...x, orders: x.orders.map((o) => at(o, 'at')), tickets: x.tickets.map((o) => at(o, 'at')), bills: [...x.bills, ...Store.old.filter((b) => !x.bills.some((y) => y.no === b.no))].map((o) => at(o, 'at')), opened: x.opened ? new Date(x.opened) : new Date(), closed: !x.opened };
    for (const k of Object.keys(FOLK)) delete FOLK[k];
    x.team.forEach((p) => { FOLK[p.id] = { ...p, id: String(p.id) }; });
    S.who = String(x.me); S.role = FOLK[S.who].role;
    for (const it of T().items) { it.first ??= { price: it.price, stock: it.stock, out: it.out }; Object.assign(it, it.first, x.goods[it.id]); }
    D.own = x.own.map((p) => ({ cat: 0, opts: [], pic: ['bag', '#8b98a8'], ...p }));
    let mine = was?.draft; if (mine === undefined || was?.closed === undefined || draw) try { mine ??= +localStorage.getItem('pos-order') || null; } catch {}
    D.draft = D.orders.some((o) => o.id === mine && !o.held && !o.table) ? mine : null;
    // What this device was doing may be finished on another one.
    if (A.order && !D.orders.some((o) => o.id === A.order)) { A.order = null; if (['sell', 'pay'].includes(A.route) && !A.busy) { shut(); A.route = homeOf(); if (!draw) toast(L('This order was finished on another device', 'កុម្ម៉ង់នេះបានបញ្ចប់នៅឧបករណ៍ផ្សេង'), 'check'); } }
    if (SH && ((SH.line !== undefined && !lineOf(SH.line)) || (SH.name === 'move' && !D.orders.some((o) => o.id === SH.from)))) shut();
    const news = (st) => D.tickets.some((y) => y.st === st && was?.tickets.find((z) => z.id === y.id)?.st !== st);
    if (was && !draw && ((A.route === 'kitchen' && news('new')) || (A.route === 'tables' && news('ready')))) beep('bell');
    if (A.route !== 'login') render(draw);
}
async function enter(pin) {
    let r; try { r = await ask('signin', S.sign === 2 ? { pin } : { who: +A.who, pin }); } catch { toast(L('The server does not answer', 'ម៉ាស៊ីនមេមិនឆ្លើយ'), 'offline'); return false; }
    if (r.status === 419) return enter(pin);
    if (!r.ok) { if (r.status !== 422) toast(esc(t(r.say)), 'alert'); return false; }
    await pull(true); return Store.state === 'in';
}
async function leave() {
    if (!Store.on) return go('login', { who: null });
    if (Store.queue.length) return toast(L('Still sending. Wait a moment.', 'កំពុងផ្ញើនៅឡើយ។ សូមរង់ចាំបន្តិច។'), 'alert');
    try { await ask('signout', {}); } catch {}
    Store.state = 'start'; go('login', { who: null }); pull(true);
}
// Bills older than the list, by their number.
let looking = 0;
function findBill(no) {
    clearTimeout(looking);
    if (!Store.on || !/^\d{1,9}$/.test(no) || D.bills.some((b) => String(b.no) === no)) return;
    looking = setTimeout(async () => { try { const r = await ask('bill', null, `&no=${no}`); if (r.bill && A.bq === no) { Store.old.push(structuredClone(r.bill)); r.bill.at = new Date(r.bill.at); D.bills.push(r.bill); render(); } } catch {} }, 350);
}
function connect() {
    if (!Store.on || S.view === 'screen') return;
    pull(true); let turn = 0;
    setInterval(() => { turn++; if (Store.state === 'device' || (Store.state === 'out' && turn % 10)) return; if (document.hidden && turn % 5) return; pull(Store.state !== 'in'); }, 3000);
    addEventListener('beforeunload', (e) => { if (Store.queue.length) e.preventDefault(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(Store.state !== 'in'); });
}
