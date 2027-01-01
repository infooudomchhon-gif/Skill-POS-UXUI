// Tests the small PHP server with a real database and a real browser. Needs PHP 8.1+ and MySQL or MariaDB.
//   node test-server.mjs [--php <path to php>] [--host 127.0.0.1] [--port 3306] [--user root] [--password ""] [--shots <folder>]
// It makes its own database with a random name (pos_test_…) and removes only that one at the end.
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { closeSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { open, sleep } from './lib/browser.mjs';
import { build, php as addPhp, start } from './make-pos.mjs';

const o = { php: 'php', host: '127.0.0.1', port: '3306', user: 'root', password: '', shots: '' }, args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 2) { const k = args[i].replace(/^--/, ''); if (!(k in o)) throw new Error(`Unknown option ${args[i]}`); o[k] = args[i + 1] ?? ''; }
const base = `pos_test_${randomBytes(4).toString('hex')}`, tmp = mkdtempSync(join(tmpdir(), 'pos-server-')), servers = [], bad = [], log = openSync(join(tmp, 'errors.txt'), 'a'); let ok = 0;
const is = (name, got, want = true) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a === b) ok++; else { bad.push(name); console.log(`FAILED: ${name}: got ${a?.slice(0, 300)}, wanted ${b}`); } };
const sql = (code, db = base) => execFileSync(o.php, ['-r', '$p = new PDO("mysql:host=$argv[1];port=$argv[2];charset=utf8mb4" . ($argv[5] ? ";dbname=$argv[5]" : ""), $argv[3], $argv[4]); $s = $p->query(stream_get_contents(STDIN)); echo json_encode($s->columnCount() ? $s->fetchAll(PDO::FETCH_ASSOC) : []);', '--', o.host, o.port, o.user, o.password, db], { input: code, encoding: 'utf8' });
const rows = (code) => JSON.parse(sql(code)), cell = (code) => +Object.values(rows(code)[0])[0];
const free = () => new Promise((r) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)); }); });

async function project(name, options, change = {}, more = '') {
    const dir = join(tmp, name); start(dir, options); const j = { ...JSON.parse(readFileSync(join(dir, 'pos.json'), 'utf8')), ...change }; writeFileSync(join(dir, 'pos.json'), JSON.stringify(j, null, 2)); addPhp(dir); build(dir);
    writeFileSync(join(dir, 'server', 'config.php'), `<?php return ${`['dsn' => 'mysql:host=${o.host};port=${o.port};dbname=${base};charset=utf8mb4', 'user' => '${o.user}', 'password' => base64_decode('${Buffer.from(o.password).toString('base64')}'), 'pos' => __DIR__ . '/../pos.json', 'timezone' => 'Asia/Phnom_Penh', 'income' => ${more || 'null'}]`};\n`);
    const ports = []; for (let i = 0; i < 3; i++) { const port = await free(); servers.push(spawn(o.php, ['-S', `127.0.0.1:${port}`, '-t', join(dir, 'dist')], { stdio: ['ignore', 'ignore', log] })); ports.push(port); }
    await sleep(700); return { dir, ports };
}
const setup = (dir, ...a) => { try { return execFileSync(o.php, [join(dir, 'server', 'setup.php'), ...a], { encoding: 'utf8' }); } catch (e) { return e.stdout + e.stderr; } };
const pinIn = (t) => t.match(/PIN: (\d{4})/)?.[1], codeIn = (t) => t.match(/": (\w{5}-\w{5})/)?.[1];
let last = Date.now() * 4096; const uid = () => ++last;
function visitor(port) {
    const jar = {}; let token = '';
    const v = { async call(what, body, head = {}) {
        const r = await fetch(`http://127.0.0.1:${port}/api.php?do=${what}`, { method: body ? 'POST' : 'GET', headers: { cookie: Object.entries(jar).map((x) => x.join('=')).join('; '), 'X-CSRF-TOKEN': token, ...(body && { 'Content-Type': 'application/json' }), ...head }, ...(body && { body: JSON.stringify(body) }) });
        for (const c of r.headers.getSetCookie()) { const [k, x] = c.split(';')[0].split('='); jar[k] = x; } const j = JSON.parse(await r.text()); if (j.token) token = j.token; return { status: r.status, ...j };
    }, save: (...changes) => v.call('save', { changes: changes.map((c) => ({ key: randomBytes(9).toString('hex'), ...c })) }),
    async one(c) { const r = await v.save(c); return r.done ? { ok: true, ...r.out[0], data: r.data } : { ok: false, say: r.say?.[0], data: r.data, status: r.status }; },
    async enter(code, who, pin) { await v.call('data'); if (code) await v.call('device', { code }); return v.call('signin', { who, pin }); }, jar };
    return v;
}

try {
    sql(`CREATE DATABASE ${base} CHARACTER SET utf8mb4`, '');
    sql('CREATE TABLE bo_income (day DATE NOT NULL, branch TINYINT UNSIGNED NOT NULL DEFAULT 0, category TINYINT UNSIGNED NOT NULL, cents BIGINT NOT NULL DEFAULT 0, count INT NOT NULL DEFAULT 0, PRIMARY KEY (day, branch, category))');
    const { dir, ports } = await project('till', { trade: 'restaurant' }, {}, "['branch' => 0, 'categories' => [0, 0, 0, 1, 2, 2]]"), first = setup(dir, 'start', 'Vanna Ly', 'លី វណ្ណា');
    const pin = { vanna: pinIn(first) }, code = codeIn(first);
    is('setup gives a PIN and a device code', [!!pin.vanna, !!code], [true, true]); is('setup runs once', /already/.test(setup(dir, 'start', 'Somebody')));
    pin.sokha = pinIn(setup(dir, 'staff', 'cashier', 'Sokha Chan')); pin.dara = pinIn(setup(dir, 'staff', 'waiter', 'Dara Kim')); pin.maly = pinIn(setup(dir, 'staff', 'kitchen', 'Maly Sok'));
    is('the last manager stays', /last manager/.test(setup(dir, 'off', '1')));

    /* ---------- the door ---------- */
    const M = visitor(ports[0]), C = visitor(ports[1]), W = visitor(ports[2]), K = visitor(ports[2]), nobody = await M.call('data');
    is('a new device learns nothing', [nobody.status, nobody.device, nobody.faces, nobody.data], [403, true, undefined, undefined]);
    is('nor can it sign in', (await M.call('signin', { who: 1, pin: pin.vanna })).status, 403); is('a wrong code is refused', (await M.call('device', { code: 'AAAAA-BBBBB' })).status, 422);
    is('the code opens', (await M.call('device', { code: code.toLowerCase() })).ok); const faces = await M.call('data'); is('then the names are shown, without PINs', [faces.status, faces.faces.length, /hash|\$2y/.test(JSON.stringify(faces))], [401, 4, false]);
    await C.call('data'); is('a code works once', (await C.call('device', { code })).status, 422);
    is('no token, no entry', (await M.call('signin', { who: 1, pin: pin.vanna }, { 'X-CSRF-TOKEN': 'x' })).status, 419);
    is('a wrong PIN is refused', (await M.call('signin', { who: 1, pin: pin.vanna === '9999' ? '9998' : '9999' })).status, 422); is('the right one opens', (await M.call('signin', { who: 1, pin: pin.vanna })).ok);
    const enter = async (v, who, p) => (await v.enter(codeIn(setup(dir, 'device', 'Tablet')), who, p)).ok;
    is('the others come in', [await enter(C, 2, pin.sokha), await enter(W, 3, pin.dara), await enter(K, 4, pin.maly)], [true, true, true]);
    const L = visitor(ports[0]); await enter(L, 1, '0000'); for (let i = 0; i < 4; i++) await L.call('signin', { who: 1, pin: '0000' }); is('five wrong PINs close the name', (await L.call('signin', { who: 1, pin: pin.vanna })).status, 429); sql('DELETE FROM pos_tries');

    /* ---------- the shift ---------- */
    const order = uid(), l1 = uid(), l2 = uid();
    is('no shift, no money', (await C.one({ do: 'pay', order, how: 'cash' })).say, 'Open a shift first.'); is('a waiter cannot open it', (await W.one({ do: 'opened', usd: 0, khr: 0, count: {} })).say, 'You may not do this.');
    is('the cashier opens', (await C.one({ do: 'opened', usd: 6000, khr: 100000, count: { u20: 3, k50000: 2 } })).data.box, { usd: 6000, khr: 100000 }); is('only one shift', (await M.one({ do: 'opened', usd: 0, khr: 0, count: {} })).ok, false);

    /* ---------- a table ---------- */
    is('a waiter starts a table', (await W.one({ do: 'open', order, table: '5', guests: 3 })).ok); is('it cannot be taken twice', (await C.one({ do: 'open', order: uid(), table: '5', guests: 2 })).ok, false); is('too many guests', (await C.one({ do: 'open', order: uid(), table: '4', guests: 40 })).ok, false);
    let r = await W.one({ do: 'line', order, k: l1, item: 1, qty: 2, grams: 0, pick: { dish: [1], extra: [0] }, note: 'No chili', price: 1 }); is('the server knows the price', r.data.orders[0].lines[0].price, 550);
    is('strange options are refused', [(await W.one({ do: 'line', order, k: uid(), item: 1, qty: 1, pick: { dish: [9] } })).ok, (await W.one({ do: 'line', order, k: uid(), item: 1, qty: 1, pick: { dish: [0, 1] } })).ok, (await W.one({ do: 'line', order, k: uid(), item: 1, qty: 1, pick: { cup: [0] } })).ok, (await W.one({ do: 'line', order, k: uid(), item: 777, qty: 1, pick: {} })).ok, (await W.one({ do: 'line', order, k: uid(), item: 1, qty: -4, pick: {} })).ok], [false, false, false, false, false]);
    await W.save({ do: 'line', order, k: l2, item: 15, qty: 2, pick: {} }); is('unsent food cannot be paid', (await C.one({ do: 'pay', order, how: 'card', due: 1700 })).say, 'Send the order to the kitchen first.');
    const ticket = uid(); r = await W.one({ do: 'send', order, ticket }); is('the kitchen gets it', [r.data.tickets.length, r.data.tickets[0].lines[0].said, r.data.tickets[0].table], [1, [['Large', 'ធំ'], ['Fried egg', 'ពងចៀន']], '5']);
    is('a sent line stays', [(await W.one({ do: 'line', order, k: l1, item: 1, qty: 1, pick: { dish: [1], extra: [0] } })).ok, (await W.one({ do: 'unline', order, k: l1 })).data.orders[0].lines.length], [false, 2]);
    is('cancelling needs a manager', (await W.one({ do: 'void', order, k: l2, why: 'Wrong dish' })).say, 'A manager must agree to this.'); is('a cashier\'s PIN is not enough', (await W.call('approve', { pin: pin.sokha })).status, 422);
    let yes = (await W.call('approve', { pin: pin.vanna })).ok; r = await W.one({ do: 'void', order, k: l2, why: 'Wrong dish', ok: yes }); is('with a manager it goes, and is written down', [r.ok, r.data.orders[0].lines.length, cell('SELECT ok_by FROM pos_voids')], [true, 1, 1]); is('one yes is good for one thing', (await W.one({ do: 'void', order, k: l1, why: 'Wrong dish', ok: yes })).ok, false);
    r = await K.call('data'); is('the kitchen sees tickets, not money', [r.data.tickets.length, r.data.bills, r.data.box], [1, [], undefined]); is('and cannot sell', (await K.one({ do: 'open', order: uid(), table: '1', guests: 1 })).ok, false);
    await K.save({ do: 'cook', ticket, k: l1, on: true }, { do: 'bump', ticket, to: 'cook' }, { do: 'bump', ticket, to: 'cook' }); r = await K.one({ do: 'bump', ticket, to: 'ready' }); is('step by step, a double press does no harm', [r.data.tickets[0].st, r.data.tickets[0].done], ['ready', [l1]]);
    is('moving', (await W.one({ do: 'move', order, table: '4', join: false })).data.orders[0].table, '4');

    /* ---------- paying ---------- */
    is('a waiter takes no money', (await W.one({ do: 'pay', order, how: 'cash', due: 1100, usd: 2000, khr: 0, give: 'mix' })).ok, false); is('a wrong total is refused', (await C.one({ do: 'pay', order, how: 'cash', due: 1, usd: 100, khr: 0, give: 'mix' })).ok, false); is('too little is refused', (await C.one({ do: 'pay', order, how: 'cash', due: 1100, usd: 1000, khr: 0, give: 'mix' })).say, 'That is not enough money.');
    is('a large discount needs a manager', [(await C.one({ do: 'off', order, pct: 20 })).ok, (await C.one({ do: 'off', order, cents: 200 })).ok, (await C.one({ do: 'off', order, pct: 10 })).ok], [false, false, true]);
    r = await C.one({ do: 'pay', order, how: 'qr', due: 495, parts: 2 }); is('half by QR', [r.left, r.no], [495, null]); is('now nothing can be taken away', [(await C.one({ do: 'off', order })).ok, (await W.one({ do: 'move', order, table: '1' })).ok], [false, false]);
    const key = randomBytes(9).toString('hex'), last1 = { do: 'pay', order, how: 'cash', due: 495, usd: 1000, khr: 0, give: 'mix', key }; r = await C.one(last1); is('the rest in cash: change in both monies', [r.back, r.left, r.no], [{ usd: 500, khr: 200 }, 0, 1001]);
    const again = await C.one(last1); is('the same payment twice counts once', [again.no, cell('SELECT COUNT(*) FROM pos_payments'), cell('SELECT COUNT(*) FROM pos_bills')], [1001, 2, 1]); is('drawer and takings', [again.data.box, again.data.took, again.data.n], [{ usd: 6500, khr: 99800 }, { cash: 495, qr: 495, card: 0 }, 1]);
    is('the bill keeps its words', [again.data.bills[0].total, again.data.bills[0].off, again.data.bills[0].lines[0].said[0][0], again.data.bills[0].by.name[0]], [990, 110, 'Large', 'Sokha Chan']); is('the back office gets the takings', rows('SELECT category, cents, count FROM bo_income'), [{ category: '0', cents: '990', count: '1' }].map((x) => (typeof rows('SELECT 1 n')[0].n === 'number' ? { category: 0, cents: 990, count: 1 } : x)));
    is('a refund needs a manager', (await C.one({ do: 'refund', bill: 1001 })).ok, false); r = await M.one({ do: 'refund', bill: 1001 }); is('then the drawer gives back', [r.data.box, r.data.took, r.data.bills[0].refund, (await M.one({ do: 'refund', bill: 1001 })).ok, cell('SELECT SUM(cents) FROM bo_income')], [{ usd: 6100, khr: 95900 }, { cash: 0, qr: 0, card: 0 }, true, false, 0]);

    /* ---------- money: the page and the server must always agree ---------- */
    const page = new Function('T', 'S', `${readFileSync(join(dir, 'dist/js/pay.js'), 'utf8').match(/function changeOf[\s\S]*?\n}\n/)[0]}${readFileSync(join(dir, 'dist/js/pay.js'), 'utf8').match(/function giveBack[\s\S]*?\n}\n/)[0]} const RATE = 4100, TWO = true, toRiel = (c) => Math.round((c * RATE) / 10000) * 100, got = () => 0, A = { pay: {} }; return (due, c, r, give) => { const x = changeOf(due, { c, r }); return x.ok ? giveBack(x, give) : null; };`)(), cases = [];
    for (let i = 0; i < 6000; i++) { const due = 1 + Math.floor(Math.random() * 9000), usd = [0, 0, 100, 500, 1000, 2000, 10000][i % 7], khr = [0, 100, 1000, 50000, 100000, Math.round(due * 41 / 100) * 100][i % 6]; cases.push([due, usd, khr, ['mix', 'usd', 'khr'][i % 3]]); }
    writeFileSync(join(tmp, 'cases.json'), JSON.stringify(cases)); writeFileSync(join(tmp, 'money.php'), `<?php define('POS_NO_ANSWER', true); require $argv[1]; echo json_encode(array_map(fn ($c) => change(...$c), json_decode(file_get_contents($argv[2]), true)));`);
    const theirs = JSON.parse(execFileSync(o.php, [join(tmp, 'money.php'), join(dir, 'server', 'api.php'), join(tmp, 'cases.json')], { encoding: 'utf8' })); is('6000 payments: the same change to the riel', cases.filter((c, i) => { const p = page(...c); return JSON.stringify(p && [p.usd, p.khr]) !== JSON.stringify(theirs[i]); }).slice(0, 3), []);

    /* ---------- products, two devices at once ---------- */
    is('only a manager changes prices', (await C.one({ do: 'goods', id: 15, price: 1, out: false })).ok, false); r = await M.one({ do: 'goods', id: 15, price: 350, stock: 5, out: false }); is('the new price and count', r.data.goods[15], { price: 350, stock: 5, out: false });
    const [a, b] = [uid(), uid()]; await Promise.all([C.save({ do: 'open', order: a }), W.save({ do: 'open', order: b, table: '1', guests: 2 })]); const both = await Promise.all([...Array(6)].map((_, i) => [C, W, M][i % 3].one({ do: 'line', order: b, k: uid(), item: 5, qty: 1, pick: {} }))); is('six lines from three devices, none lost', [both.every((x) => x.ok), cell(`SELECT COUNT(*) FROM pos_lines WHERE order_id = ${b}`)], [true, 6]);
    await C.save({ do: 'line', order: a, k: uid(), item: 15, qty: 4, pick: {} }); is('not more than there is', (await C.one({ do: 'line', order: a, k: uid(), item: 15, qty: 2, pick: {} })).ok, false); const pays = await Promise.all([C, M].map((v) => v.one({ do: 'pay', order: a, how: 'card', due: 1400, ticket: uid() }))); is('two devices pay one order: one bill', [pays.filter((x) => x.ok).length, cell(`SELECT COUNT(*) FROM pos_bills WHERE order_id = ${a}`)], [1, 1]); is('stock goes down', (await M.call('data')).data.goods[15].stock, 1);
    is('nothing new is a short answer', (await M.call(`data&rev=${(await M.call('data')).data.rev}`)).same);
    is('an old bill by its number', [(await C.call('bill&no=1001')).bill.total, (await W.call('bill&no=1001')).status], [990, 403]);
    setup(dir, 'off', '3'); is('somebody who left is out at once', (await W.call('data')).status, 401); setup(dir, 'on', '3');

    /* ---------- the end of the day ---------- */
    r = await C.one({ do: 'closed', usd: 6000, khr: 95900, count: { u20: 3, k20000: 4 }, why: 'One dollar missing' }); is('closing', [r.data.opened, r.data.before.usd], [null, 6000]); is('what was missing is kept', rows('SELECT want_usd - close_usd d, why FROM pos_shifts')[0].why, 'One dollar missing'); is('the difference', cell('SELECT want_usd - close_usd FROM pos_shifts'), 100);

    /* ---------- a real browser, from the device code to the receipt ---------- */
    const p = await open(`http://127.0.0.1:${ports[0]}/`, 1280, 800), P = `const wait=(n)=>new Promise(r=>setTimeout(r,n)),until=async(f,n=60)=>{for(let i=0;i<n;i++){if(f())return true;await wait(100)}return false},tap=(a,g)=>{const e=[...document.querySelectorAll('[data-act="'+a+'"]')].find(x=>g===undefined||x.dataset.arg===String(g));if(!e)throw new Error('no button '+a+' '+g);if(e.disabled)throw new Error('disabled '+a);e.dispatchEvent(new MouseEvent('click',{bubbles:true}))},type=(s)=>{for(const k of s)document.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true}))};`, does = async (name, script, want) => { let x; try { x = await p.run(P + script); } catch (e) { x = `ERROR ${e.message.slice(0, 200)}`; } is(name, x, want); }, shot = async (n) => { if (o.shots) { mkdirSync(o.shots, { recursive: true }); await p.shot(join(resolve(o.shots), `${n}.png`)); } };
    await does('browser: asks for the device code', `return [Store.state,!!document.querySelector('[data-in=device]')]`, ['device', true]); await shot('1-device'); sql('DELETE FROM pos_tries');
    await does('browser: the code lets it in', `document.querySelector('[data-in=device]').value='${codeIn(setup(dir, 'device', 'Browser'))}';tap('device');await until(()=>Store.state==='out');return Object.values(FOLK).map(x=>x.name[0])`, ['Vanna Ly', 'Sokha Chan', 'Dara Kim', 'Maly Sok']);
    await does('browser: no sample PINs', `tap('face','2');return document.querySelectorAll('.hint').length`, 0); await does('browser: wrong PIN', `type('0000');await until(()=>A.bad);return A.route`, 'login');
    await does('browser: PIN, then open the shift', `type('${pin.sokha}');await until(()=>A.route==='count');tap('aslast');tap('openshift');await until(()=>!Store.queue.length);return [A.route,D.box,D.closed]`, ['tables', { usd: 6000, khr: 80000 }, false]);
    await does('browser: a table, food, kitchen', `tap('table','5');tap('guests','2');tap('start','5');tap('add','15');tap('add','16');tap('add','16');tap('send');await until(()=>!Store.queue.length&&!Store.busy);return [cur().lines.length,cur().lines.map(l=>l.sent),D.tickets.at(-1).lines.length,cur().lines[0].price]`, [2, [true, true], 2, 350]); await shot('2-order');
    await does('browser: another device adds, this one sees it', `return cur().id`, await p.run('return cur().id')); const tableOrder = await p.run('return cur().id'); await M.save({ do: 'line', order: tableOrder, k: uid(), item: 5, qty: 1, pick: {} }); await does('browser: it appears by itself', `await until(()=>cur().lines.length===3);return cur().lines.length`, 3);
    await does('browser: pays in cash', `tap('send');await until(()=>!Store.queue.length&&!Store.busy);tap('pay');const d=dueOf(cur());tap('fast','usd:'+(Math.ceil(d/1000)*1000));tap('paid','cash');await until(()=>A.route==='done');const b=D.bills.find(x=>x.no===A.bill);return [b.total===d,b.pays[0].back.usd+Math.round(b.pays[0].back.khr/41)>0,document.querySelector('.receipt').textContent.includes(String(b.no)),D.n]`, [true, true, true, 1]); await shot('3-paid');
    await does('browser: a refund with the manager\'s PIN', `const n=A.bill;tap('go','bills');tap('seebill',n);tap('refund',n);type('${pin.vanna}');await until(()=>D.bills.find(x=>x.no===n).refund);return [D.bills.find(x=>x.no===n).refund,SH]`, [true, null]);
    await does('browser: stays signed in after loading again', `sessionStorage.x=1;setTimeout(()=>location.reload(),50);return 1`, 1); await sleep(1600); await does('browser: and shows the tables', `await until(()=>A.route==='tables');return [A.route,S.role]`, ['tables', 'cashier']);
    await does('browser: a lost line keeps the work', `const real=fetch;window.fetch=()=>Promise.reject(new Error('off'));tap('go','sell');tap('add','16');await until(()=>D.offline);const shown=!!document.querySelector('.chip.warn');window.fetch=real;await until(()=>!D.offline&&!Store.queue.length,80);return [shown,cur().lines.length,D.offline]`, [true, 1, false]); await does('browser: the server has it', `return D.rev>0`, true); is('one line on the server', cell(`SELECT COUNT(*) FROM pos_lines l JOIN pos_orders o ON o.id = l.order_id WHERE o.status = 0 AND o.table_code IS NULL`), 1);
    await does('browser: signs out', `tap('me');tap('out');await until(()=>Store.state==='out');return [A.route,D.orders.length]`, ['login', 0]); is('browser: no errors', p.errors, []); await p.close();

    /* ---------- PIN only, scanning, one currency ---------- */
    sql(rows('SHOW TABLES').map((x) => Object.values(x)[0]).map((t) => `DROP TABLE ${t}`).join(';')); const m = await project('mart', { trade: 'mart' }, { rate: 0, sign: '€', cashNotes: [100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01] }), s2 = setup(m.dir, 'start', 'Boss One'), Z = visitor(m.ports[0]); await Z.call('data'); await Z.call('device', { code: codeIn(s2) });
    is('PIN only: no names are told', (await Z.call('data')).faces, []); is('PIN only: the PIN is enough', (await Z.call('signin', { pin: pinIn(s2) })).ok); await Z.save({ do: 'opened', usd: 5000, khr: 0, count: {} }); const z = uid(), own = uid(); await Z.save({ do: 'open', order: z }, { do: 'product', id: own, code: '8850000000017', name: 'Candle', price: 125 }, { do: 'line', order: z, k: uid(), item: own, qty: 2, pick: {} }, { do: 'line', order: z, k: uid(), item: 17, qty: 1, grams: 845, pick: {} });
    r = await Z.one({ do: 'pay', order: z, how: 'cash', due: 250 + Math.round(845 * 320 / 1000), usd: 1000, khr: 0, give: 'mix' }); is('one currency: change in cents, no riel', r.back, { usd: 1000 - 250 - Math.round(845 * 320 / 1000), khr: 0 });
    is('no errors in the server log', (readFileSync(join(tmp, 'errors.txt'), 'utf8').match(/pos: .*|PHP (Warning|Notice|Deprecated|Fatal).*/g) ?? []).slice(0, 3), []);
} catch (e) { bad.push(e.message); console.log(e.stack); }
finally {
    servers.forEach((s) => s.kill()); await sleep(300);
    if (/^pos_test_[0-9a-f]{8}$/.test(base)) sql(`DROP DATABASE IF EXISTS ${base}`, ''); // only the one made above
    closeSync(log); try { rmSync(tmp, { recursive: true, force: true }); } catch {}
}
console.log(`${ok} checks passed${bad.length ? `, ${bad.length} FAILED` : ''}.`); process.exit(bad.length ? 1 : 0);
