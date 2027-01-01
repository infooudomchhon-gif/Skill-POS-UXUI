// Taking money: cash in two currencies, a QR code or a card; discounts, sharing the bill, change and the receipt.
const HOW = { cash: ['Cash', 'សាច់ប្រាក់', 'cash'], qr: ['QR code', 'QR Code', 'qr'], card: ['Card', 'កាត', 'card'] };
const freshPay = () => ({ how: 'cash', usd: '', khr: '', field: 'usd', give: 'mix', parts: 0, pick: null, step: 1, wait: 0 });
// What must be paid now: everything, an equal part, or the chosen lines.
function nowDue(o) {
    const p = A.pay, left = leftOf(o);
    if (p.parts > 1) return Math.min(left, Math.round(left / p.parts));
    if (p.pick) { const open = o.lines.filter((l) => !l.paid), all = open.every((l) => p.pick.includes(l.k)); return all ? left : Math.min(left, Math.round((open.filter((l) => p.pick.includes(l.k)).reduce((a, l) => a + lineSum(l), 0) * dueOf(o)) / subOf(o))); }
    return left;
}
const got = () => ({ c: Math.round((parseFloat(A.pay.usd) || 0) * 100), r: +A.pay.khr || 0 });
// Change in cents. Paid in riel only, it is counted in riel, so 100 riel are never lost.
function changeOf(due, g = got()) {
    if (g.r && !g.c) { const need = toRiel(due); return { ok: g.r >= need, r: g.r - need, c: ((g.r - need) * 100) / RATE }; }
    const c = g.c + (g.r ? (g.r * 100) / RATE : 0) - due; // a riel note is never worth exactly one cent: half a 100-riel note may be missing
    return { ok: c > (g.r ? -1.25 : -0.001), c: Math.max(0, c) };
}
// The same change three ways: dollars, riel, or whole dollars with the small rest in riel.
function giveBack(ch, how = A.pay.give) {
    if (how === 'khr') return { usd: 0, khr: ch.r ?? toRiel(ch.c) };
    if (how === 'usd' || !TWO) return { usd: Math.round(ch.c), khr: 0 };
    const whole = Math.floor((ch.c + 0.01) / 100) * 100, rest = Math.round(((ch.c - whole) * RATE) / 10000) * 100;
    return rest >= RATE ? { usd: whole + 100, khr: 0 } : { usd: whole, khr: rest };
}
const moneyWords = (g) => [g.usd ? usd(g.usd).replace(/\.00$/, '') : '', g.khr ? riel(g.khr) : ''].filter(Boolean).join(' + ') || usd(0);
const NOTE_USD = POS.notes ?? [100, 50, 20, 10, 5, 1], NOTE_KHR = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 100];
const split = (v, list) => list.map((n) => { const k = Math.floor(v / n + 1e-9); v -= k * n; return [n, k]; }).filter((x) => x[1]);
const bill = (n, cur2, k) => `<span class="note ${cur2}" style="--t:${(cur2 === 'usd' ? NOTE_USD : NOTE_KHR).indexOf(n)}">${cur2 === 'usd' ? `${SIGN}${n < 1 ? n.toFixed(2) : n}` : `${n.toLocaleString('en-US')}៛`}${k > 1 ? `<em>× ${k}</em>` : ''}</span>`;
const notesFor = (g) => `<div class="notes">${split(TWO ? Math.floor(g.usd / 100) : g.usd / 100, NOTE_USD).map(([n, k]) => bill(n, 'usd', k)).join('')}${split(g.khr, NOTE_KHR).map(([n, k]) => bill(n, 'khr', k)).join('')}</div>`;
const quickUsd = (due) => [...new Set([due, ...[100, 500, 1000, 2000, 5000, 10000].map((n) => Math.ceil(due / n) * n)])].sort((a, b) => a - b).slice(0, 5);
const quickKhr = (due) => { if (!TWO) return []; const r = toRiel(due); return [...new Set([r, ...[5000, 10000, 50000, 100000].map((n) => Math.ceil(r / n) * n)])].sort((a, b) => a - b).slice(0, 3); };

const quickRow = (due) => `<div class="fast">${quickUsd(due).map((c, i) => `<button type="button" class="num" data-act="fast" data-arg="usd:${c}">${i ? usd(c).replace('.00', '') : `<small>${L('Exact', 'គត់')}</small>${usd(c)}`}</button>`).join('')}${quickKhr(due).map((r) => `<button type="button" class="num khr" data-act="fast" data-arg="khr:${r}">${riel(r)}</button>`).join('')}</div>`;
const fields = () => `<div class="got">${[['usd', TWO ? L('Dollars', 'ដុល្លារ') : L('Received', 'ទទួលបាន'), `${SIGN}${A.pay.usd || 0}`], ['khr', L('Riel', 'រៀល'), riel(+A.pay.khr || 0)]].slice(0, TWO ? 2 : 1).map(([k, n, v]) => `<button type="button" data-act="field" data-arg="${k}" aria-pressed="${A.pay.field === k}"><small>${n}</small><b class="num">${v}</b></button>`).join('')}</div>`;
function changeBox(due) {
    const g = got(), ch = changeOf(due, g), any = g.c || g.r;
    if (!any) return `<div class="change idle"><span>${L('Change', 'លុយអាប់')}</span><b>${L('Enter what the customer gives', 'វាយលុយដែលទទួលបាន')}</b></div>`;
    if (!ch.ok) { const miss = due - g.c - (g.r ? (g.r * 100) / RATE : 0); return `<div class="change short"><span>${L('Still missing', 'នៅខ្វះ')}</span><b class="num">${usd(Math.ceil(miss))}</b></div>`; }
    return `<div class="change good"><span>${L('Change', 'លុយអាប់')}</span><b class="num">${moneyWords(giveBack(ch))}</b>${TWO ? seg('give', A.pay.give, [['mix', `${SIGN} + ៛`], ['usd', SIGN], ['khr', '៛']], L('Give change in', 'អាប់ជា'), 'slim') : ''}</div>`;
}
// Looks like a QR code, is not one: a real one comes from the bank.
function fakeQr(seed) {
    let v = seed * 7919 + 17; const next = () => (v = (v * 48271) % 2147483647) / 2147483647, n = 25, eye = (x, y) => (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9), mid = (x, y) => x > 8 && x < 16 && y > 8 && y < 16;
    let out = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!eye(x, y) && !mid(x, y) && next() > 0.5) out += `<rect x="${x}" y="${y}" width="1.030" height="1.030"/>`;
    const e = (x, y) => `<path d="M${x} ${y}h7v7h-7ZM${x + 1} ${y + 1}v5h5v-5Z" fill-rule="evenodd"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3"/>`;
    return `<svg class="qr" viewBox="-2 -2 29 29" role="img" aria-label="${L('Sample QR code', 'QR គំរូ')}"><rect x="-2" y="-2" width="29" height="29" rx="1.500" fill="#fff"/><g fill="#14181f">${out}${e(0, 0)}${e(18, 0)}${e(0, 18)}</g><rect x="6.900" y="9.700" width="11.200" height="5.600" rx="1" fill="#14181f"/><text x="12.500" y="13.350" fill="#fff" font-size="2.300" font-weight="700" text-anchor="middle">${L('SAMPLE', 'គំរូ')}</text></svg>`;
}
// The shop's own QR picture; without one a sample is drawn, but never in a till that is connected.
const qrPic = (seed) => (POS.qr ? `<img class="qr" src="${esc(POS.qr)}" alt="QR">` : Store.on ? `<span class="terminal">${icon('qr', 54)}<i></i></span>` : fakeQr(seed));
const qrBox = (o, due) => { const try1 = !POS.qr && !Store.on; return `<div class="qr-box">${qrPic(o.no)}<div><p>${POS.qr || try1 ? L('The customer scans this with their bank app.', 'អតិថិជនស្កេនជាមួយកម្មវិធីធនាគារ។') : L('Show the QR code of your bank and say the amount.', 'បង្ហាញ QR របស់ធនាគារអ្នក ហើយប្រាប់ចំនួនលុយ។')}</p><strong class="num">${usd(due)}</strong>${TWO ? `<small class="num">${riel(toRiel(due))}</small>` : ''}<p class="waiting"><i></i>${try1 ? L('Waiting for the payment', 'កំពុងរង់ចាំការបង់ប្រាក់') : L('Look in your bank app before you press.', 'មើលក្នុងកម្មវិធីធនាគារសិន មុនចុច។')}</p>${btn('paid', try1 ? L('Sample: customer has paid', 'គំរូ៖ អតិថិជនបង់ហើយ') : L('The money has arrived', 'លុយចូលហើយ'), { icon: 'check', kind: 'primary', arg: 'qr', extra: A.busy ? 'disabled' : '' })}</div></div>`; };
const cardBox = (due) => `<div class="qr-box"><span class="terminal">${icon('card', 54)}<i></i></span><div><p>${L('Type this amount on the card machine.', 'វាយចំនួននេះលើម៉ាស៊ីនកាត។')}</p><strong class="num">${usd(due)}</strong><p class="muted">${L('Press the button when the machine says approved.', 'ចុចប៊ូតុង ពេលម៉ាស៊ីនថាជោគជ័យ។')}</p>${btn('paid', L('Approved', 'ជោគជ័យ'), { icon: 'check', kind: 'primary', arg: 'card', extra: A.busy ? 'disabled' : '' })}</div></div>`;
const cashBox = (due, quick = true) => `<div class="cash-box"><div>${quick ? quickRow(due) : ''}${fields()}${changeBox(due)}</div>${pad('digit', '.')}</div>`;
const finishBtn = (due) => btn('paid', A.busy ? L('One moment', 'សូមរង់ចាំ') : L('Finish payment', 'បញ្ចប់ការគិតលុយ'), { icon: 'check', kind: 'primary big grow', arg: 'cash', extra: !A.busy && changeOf(due).ok && (got().c || got().r || !due) ? '' : 'disabled' });
const extras = (o) => `<div class="extras">${btn('discount', o.off ? `${L('Discount', 'បញ្ចុះតម្លៃ')} ${o.off.pct ? `${o.off.pct}%` : usd(o.off.cents)}` : L('Discount', 'បញ្ចុះតម្លៃ'), { icon: 'percent', kind: o.off ? 'on' : '' })}${btn('share', A.pay.parts > 1 ? L(`${A.pay.parts} equal parts`, `ចែក ${A.pay.parts} ស្មើគ្នា`) : A.pay.pick ? L('Chosen lines', 'តាមមុខ') : L('Split the bill', 'ចែកវិក្កយបត្រ'), { icon: 'split', kind: A.pay.parts > 1 || A.pay.pick ? 'on' : '' })}</div>`;
const billBox = (o) => `<aside class="pay-bill"><h2>${titleOf(o)}</h2><ul data-keep="paybill">${o.lines.map((l) => `<li class="${l.paid ? 'is-paid' : ''}"><span class="num">${l.kg ? '' : `${l.qty} ×`}</span><span>${esc(t(item(l.id).name))}<small>${esc(words(l).join(', '))}</small></span><b class="num">${usd(lineSum(l))}</b></li>`).join('')}</ul><dl class="sums">${offOf(o) ? `<div class="minus"><dt>${L('Discount', 'បញ្ចុះតម្លៃ')}</dt><dd class="num">−${usd(offOf(o))}</dd></div>` : ''}${T().tax ? `<div><dt>${L(`Includes VAT ${T().tax}%`, `រួមអាករ VAT ${T().tax}%`)}</dt><dd class="num">${usd(taxOf(dueOf(o)))}</dd></div>` : ''}${o.pays.map((p) => `<div class="minus"><dt>${L('Paid', 'បានបង់')} · ${t(HOW[p.how])}</dt><dd class="num">−${usd(p.cents)}</dd></div>`).join('')}<div class="total"><dt>${L('Total', 'សរុប')}</dt><dd class="num">${usd(leftOf(o))}</dd></div></dl></aside>`;
PAGES.pay = () => {
    const o = cur();
    if (!o || !o.lines.length) return `<section class="page">${empty('cash', L('No order to pay', 'គ្មានកុម្ម៉ង់ត្រូវគិតលុយ'), L('Add something first.', 'សូមបន្ថែមមុខទំនិញជាមុន។'), btn('home', L('Back to selling', 'ត្រឡប់ទៅលក់'), { kind: 'primary' }))}</section>`;
    if (D.closed) return `<section class="page">${empty('drawer', L('The shift is closed', 'វេនបានបិទ'), L('Open a shift first, then take money.', 'សូមបើកវេនសិន ទើបអាចគិតលុយ។'), btn('go', L('Open the shift', 'បើកវេន'), { kind: 'primary', arg: 'count' }))}</section>`;
    const due = nowDue(o), part = due !== leftOf(o), p = A.pay;
    const amount = `<div class="due"><small>${part ? L('To pay now', 'បង់ឥឡូវ') : L('To pay', 'ត្រូវបង់')}</small>${roll('due', due, 'strong')}${TWO ? `<span class="num">${riel(toRiel(due))}</span>` : ''}${part ? `<em class="num">${L(`of ${usd(leftOf(o))}`, `ក្នុងចំណោម ${usd(leftOf(o))}`)}</em>` : ''}</div>`;
    const head = `<header class="page-head">${btn('home', L('Back', 'ថយក្រោយ'), { icon: 'back', arg: 'sell' })}<h1>${L('Payment', 'គិតលុយ')}</h1>${extras(o)}</header>`;
    const ways = (cls) => `<div class="ways ${cls}" role="group" aria-label="${L('Payment method', 'វិធីបង់ប្រាក់')}">${Object.entries(HOW).map(([k, h]) => `<button type="button" data-act="how" data-arg="${k}" aria-pressed="${p.how === k && (S.pay !== 2 || p.step === 2)}">${icon(h[2], cls ? 40 : 23)}<span>${t(h)}</span></button>`).join('')}</div>`;
    if (S.pay === 2) return `<section class="page pay pay-2">${head}<ol class="dots"><li class="on"></li><li class="${p.step > 1 ? 'on' : ''}"></li></ol>${amount}${p.step === 1 ? `<h2 class="q">${L('How does the customer pay?', 'អតិថិជនបង់តាមអ្វី?')}</h2>${ways('huge')}` : `<div class="pay-step">${p.how === 'cash' ? cashBox(due) : p.how === 'qr' ? qrBox(o, due) : cardBox(due)}<div class="pay-do">${btn('paystep', L('Other method', 'វិធីផ្សេង'), { icon: 'back' })}${p.how === 'cash' ? finishBtn(due) : ''}</div></div>`}</section>`;
    if (S.pay === 3) return `<section class="page pay pay-3">${head}${amount}${p.step === 2 ? `<div class="pay-step">${p.how === 'cash' ? cashBox(due, false) : p.how === 'qr' ? qrBox(o, due) : cardBox(due)}<div class="pay-do">${btn('paystep', L('Back', 'ថយក្រោយ'), { icon: 'back' })}${p.how === 'cash' ? finishBtn(due) : ''}</div></div>` : `<p class="muted tip">${L('Press the note the customer gives. The change comes next.', 'ចុចលើក្រដាសប្រាក់ដែលអតិថិជនឱ្យ។ លុយអាប់បង្ហាញបន្ទាប់។')}</p><div class="big-notes">${quickUsd(due).map((c, i) => `<button type="button" class="num ${i ? '' : 'exact'}" data-act="oncash" data-arg="usd:${c}">${i ? usd(c).replace('.00', '') : `<small>${L('Exact', 'គត់')}</small>${usd(c)}`}</button>`).join('')}${quickKhr(due).map((r) => `<button type="button" class="num khr" data-act="oncash" data-arg="khr:${r}">${riel(r)}</button>`).join('')}</div><div class="big-ways"><button type="button" data-act="how2" data-arg="cash">${icon('edit', 26)}${L('Other amount', 'ចំនួនផ្សេង')}</button><button type="button" data-act="how2" data-arg="qr">${icon('qr', 26)}${t(HOW.qr)}</button><button type="button" data-act="how2" data-arg="card">${icon('card', 26)}${t(HOW.card)}</button></div>`}</section>`;
    return `<section class="page pay pay-1">${billBox(o)}<div class="pay-main">${head}${amount}${ways('')}${p.how === 'cash' ? cashBox(due) : p.how === 'qr' ? qrBox(o, due) : cardBox(due)}${p.how === 'cash' ? `<div class="pay-do">${finishBtn(due)}</div>` : ''}</div></section>`;
};
SHEETS.discount = () => { const o = cur(); return sheetBox(L('Discount', 'បញ្ចុះតម្លៃ'), `<div class="opts">${[0, 5, 10, 15, 20, 50].map((n) => `<button type="button" data-act="off" data-arg="pct:${n}" aria-pressed="${n ? o.off?.pct === n : !o.off}"><span>${n ? `${n}%` : L('None', 'គ្មាន')}</span>${n > POS.maxOff && S.role !== 'manager' ? `<small>${icon('lock', 13)}${L('Manager', 'អ្នកគ្រប់គ្រង')}</small>` : n ? `<small class="num">−${usd(Math.round((subOf(o) * n) / 100))}</small>` : ''}</button>`).join('')}</div><h3>${L('Or an amount', 'ឬជាចំនួនទឹកប្រាក់')}</h3><div class="opts">${[50, 100, 200].map((c) => `<button type="button" data-act="off" data-arg="cents:${c}" aria-pressed="${o.off?.cents === c}"><span class="num">−${usd(c)}</span></button>`).join('')}</div>`); };
SHEETS.share = () => {
    const o = cur(), p = A.pay, open = o.lines.filter((l) => !l.paid);
    return sheetBox(L('Split the bill', 'ចែកវិក្កយបត្រ'), `<h3>${L('In equal parts', 'ចែកស្មើគ្នា')}</h3><div class="counts">${[1, 2, 3, 4, 5, 6].map((n) => `<button type="button" data-act="parts" data-arg="${n}" aria-pressed="${n === 1 ? p.parts < 2 && !p.pick : p.parts === n}">${n === 1 ? L('Whole', 'ទាំងមូល') : n}</button>`).join('')}</div>${p.parts > 1 ? `<p class="num muted">${p.parts} × ${usd(Math.round(leftOf(o) / p.parts))}</p>` : ''}<h3>${L('Or choose what this person had', 'ឬជ្រើសតាមមុខដែលម្នាក់នេះញ៉ាំ')}</h3><ul class="picks">${open.map((l) => `<li><button type="button" role="checkbox" aria-checked="${!!p.pick?.includes(l.k)}" data-act="pickline" data-arg="${l.k}"><i>${icon('check', 16)}</i><span>${l.kg ? '' : `${l.qty} × `}${esc(t(item(l.id).name))}</span><b class="num">${usd(lineSum(l))}</b></button></li>`).join('')}</ul>`, btn('shut', `${L('Pay now', 'បង់ឥឡូវ')}: ${usd(nowDue(o))}`, { kind: 'primary grow big' }));
};

async function settle(how) {
    const o = cur(), p = A.pay, due = nowDue(o), g = how === 'cash' ? got() : { c: 0, r: 0 }, ch = how === 'cash' ? changeOf(due, g) : { ok: true, c: 0 };
    if (!ch.ok || A.busy || (due < 1 && leftOf(o) > 0)) return;
    let back = how === 'cash' ? giveBack(ch) : { usd: 0, khr: 0 }, left, no;
    if (Store.on) {
        // The server counts again. It is the only one that says "paid"; until then the button waits.
        A.busy = true; render();
        const r = await push('pay', { order: o.id, how, due, parts: p.parts, pick: p.pick, usd: g.c, khr: g.r, give: p.give, ticket: uid() });
        A.busy = false;
        if (!r.ok) return render();
        ({ back, left, no } = r.out);
    } else {
        o.pays.push({ how, cents: due, usd: g.c, khr: g.r, back });
        if (how === 'cash') { D.box.usd += g.c - back.usd; D.box.khr += g.r - back.khr; }
        D.took[how] += due;
        if (p.pick) o.lines.forEach((l) => { if (p.pick.includes(l.k)) l.paid = true; });
        left = leftOf(o);
        if (!left) {
            if (T().kitchen && !o.table) sendToKitchen(o);
            o.lines.forEach((l) => { D.sold[l.id] = (D.sold[l.id] ?? 0) + (l.kg ? 0 : l.qty); });
            no = ++D.billNo;
            D.bills.unshift({ no, order: o.no, table: o.table, to: o.to, at: new Date(), by: { name: who().name }, lines: o.lines.map((l) => ({ name: item(l.id).name, id: l.id, kg: l.kg, qty: l.qty, price: l.price, sum: lineSum(l), pick: l.pick })), sub: subOf(o), off: offOf(o), pct: o.off?.pct, total: dueOf(o), pays: o.pays });
            if (D.offline) D.waiting++;
            D.orders = D.orders.filter((x) => x !== o);
        }
    }
    beep('paid');
    if (left > 0) { A.pay = { ...freshPay(), parts: p.parts > 2 ? p.parts - 1 : 0 }; toast(L(`${usd(due)} paid. Change: ${moneyWords(back)}`, `បានបង់ ${usd(due)}។ អាប់៖ ${moneyWords(back)}`)); return render(true); }
    if (D.draft === o.id) draft(null);
    Object.assign(A, { order: null, bill: no, pay: freshPay(), cartOpen: false }); go('done');
}
PAGES.done = () => {
    const b = D.bills.find((x) => x.no === A.bill) ?? D.bills[0];
    if (!b) return `<section class="page">${empty('bill', L('No bill yet', 'មិនទាន់មានវិក្កយបត្រ'), '', btn('home', L('Back to selling', 'ត្រឡប់ទៅលក់'), { kind: 'primary' }))}</section>`;
    const last = b.pays[b.pays.length - 1], g = last.back, any = g.usd || g.khr;
    return `<section class="page done"><div class="done-main"><span class="tick"><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="36"/><path d="m24 41 11 11 21-23"/></svg></span><h1>${L('Paid', 'បានបង់ប្រាក់រួច')}</h1><p class="muted num">${usd(b.total)} · ${[...new Set(b.pays.map((p) => t(HOW[p.how])))].join(', ')}${b.table ? ` · ${L('Table', 'តុ')} ${b.table}` : T().way === 'quick' ? ` · ${L('Order', 'លេខ')} ${b.order}` : ''}</p>${last.how === 'cash' ? `<div class="back-box"><small>${any ? L('Give back', 'លុយត្រូវអាប់') : L('No change to give', 'មិនបាច់អាប់ទេ')}</small>${any ? `<strong class="num">${moneyWords(g)}</strong>${notesFor(g)}` : ''}</div>` : ''}<div class="done-do">${btn('print', L('Print receipt', 'បោះពុម្ពវិក្កយបត្រ'), { icon: 'print', arg: b.no })}${btn('home', T().way === 'tables' ? L('Back to tables', 'ត្រឡប់ទៅតុ') : L('Next customer', 'អតិថិជនបន្ទាប់'), { icon: 'right', kind: 'primary big' })}</div></div><div class="slot" aria-hidden="true"><div class="feed">${paper(b)}</div></div></section>`;
};

/* ---------- The receipt: three styles on 58 or 80 mm paper ---------- */
const dated = (d) => `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()} ${clock(d)}`;
function paper(b) {
    const line = (l) => { const w = words(l); return `<tr><td>${l.kg ? '' : `${l.qty} × `}${esc(t(l.name))}${w.length ? `<small>${esc(w.join(', '))}</small>` : ''}</td><td class="num">${usd(l.sum)}</td></tr>`; };
    const name = esc(t(T().name)), R = POS.receipt, place = [t(R.address), R.phone].filter(Boolean).map(esc).join('<br>'), g = b.pays[b.pays.length - 1], row = (a, v, c = '') => `<tr class="${c}"><td>${a}</td><td class="num">${v}</td></tr>`;
    const about = `<p class="rc-meta"><span>${L('No.', 'លេខ')} ${b.no}</span><span>${dated(b.at)}</span><span>${b.table ? `${L('Table', 'តុ')} ${b.table}` : `${L('Order', 'កុម្ម៉ង់')} ${b.order}`}</span><span>${esc(t(b.by.name))}</span></p>`;
    const sums = `<table class="rc-sums">${b.off ? row(L('Subtotal', 'សរុបរង'), usd(b.sub)) + row(`${L('Discount', 'បញ្ចុះតម្លៃ')}${b.pct ? ` ${b.pct}%` : ''}`, `−${usd(b.off)}`) : ''}${row(L('Total', 'សរុប'), usd(b.total), 'rc-total')}${TWO ? row(L('In riel', 'ជាលុយរៀល'), riel(b.rate ? Math.round((b.total * b.rate) / 10000) * 100 : toRiel(b.total))) : ''}${(b.tax ?? T().tax) ? row(L(`VAT ${b.tax ?? T().tax}% inside`, `រួមអាករ ${b.tax ?? T().tax}%`), usd(b.tax === undefined ? taxOf(b.total) : Math.round((b.total * b.tax) / (100 + b.tax)))) : ''}${b.pays.map((p) => row(t(HOW[p.how]), p.how === 'cash' ? moneyWords({ usd: p.usd, khr: p.khr }) : usd(p.cents))).join('')}${g.back.usd || g.back.khr ? row(L('Change', 'លុយអាប់'), moneyWords(g.back)) : ''}</table>`;
    const top = { 1: `<header><span class="rc-logo">${POS.logo ? `<img src="${esc(POS.logo)}" alt="">` : icon(T().icon, 26)}</span><h3>${name}</h3><p>${place}</p></header>${about}`, 2: `<header class="rc-dark"><h3>${name}</h3><strong class="num">${usd(b.total)}</strong><p>${dated(b.at)}</p></header>${about}`, 3: `<header class="rc-left"><h3>${name}</h3><b class="rc-no num">${b.table ?? b.order}</b></header>${about}` }[S.paper];
    return `<article class="receipt rc-${S.paper} w${S.roll} ${b.refund ? 'is-refund' : ''}">${top}<table class="rc-lines">${b.lines.map(line).join('')}</table>${sums}<footer>${S.paper === 1 ? '' : `<p>${place}</p>`}${R.tax ? `<p>${L('Tax number', 'លេខអាករ')}: ${esc(R.tax)}</p>` : ''}${b.refund ? `<p><b>${L('REFUNDED', 'បានសងប្រាក់វិញ')}</b></p>` : ''}<p>${esc(t(R.thanks))}</p>${S.paper === 3 ? '' : bars(ean(b.no * 10 + 7))}</footer></article>`;
}
