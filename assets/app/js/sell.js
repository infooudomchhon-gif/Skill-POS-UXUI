// The selling screen: categories, products and the order. The same three parts serve a table, a counter and a scanner.
const HUE = ['var(--c0)', 'var(--c1)', 'var(--c2)', 'var(--c3)'];
const found = () => {
    const q = A.q.trim().toLowerCase();
    return [...T().items, ...D.own].filter((it) => !it.hide && (q ? it.name.some((n) => n.toLowerCase().includes(q)) || it.code.includes(q) : A.cat === 'all' || it.cat === +A.cat));
};
const priceTag = (it) => `<span class="price num">${it.was ? `<s>${usd(it.was)}</s> ` : ''}${usd(it.price)}${it.kg ? '<small>/kg</small>' : ''}</span>`;
function product(it, i, o) {
    const n = o ? o.lines.filter((l) => l.id === it.id).reduce((a, l) => a + (l.kg ? 1 : l.qty), 0) : 0, left = stockOf(it), out = it.out || (left !== null && left <= 0 && POS.stockBlocks), hue = HUE[T().cats[it.cat]?.[3] ?? 0];
    const badge = `${n ? `<em class="in-cart num">${n}</em>` : ''}${out ? `<em class="tagged out">${L('Sold out', 'អស់')}</em>` : it.set ? `<em class="tagged">${L('Set', 'ឈុត')}</em>` : left !== null && left <= 5 ? `<em class="tagged low">${L(`${Math.max(0, left)} left`, `នៅ ${Math.max(0, left)}`)}</em>` : ''}`;
    return `<button type="button" class="item ${out ? 'is-out' : ''} enter" style="--hue:${hue};--n:${Math.min(i, 14)}" data-act="add" data-arg="${it.id}" ${out ? 'aria-disabled="true"' : ''}><span class="shot">${S.menu === 2 ? '' : picture(it.pic)}${badge}</span><span class="about"><b>${esc(t(it.name))}</b>${it.set && S.menu !== 2 ? `<small>${esc(it.set.map(t).join(', '))}</small>` : ''}${priceTag(it)}</span></button>`;
}
const cats = () => [['all', 'grid', L('All', 'ទាំងអស់'), 0], ...T().cats.map(([i, en, kh, h], n) => [n, i, L(en, kh), h])];
const catBar = () => `<nav class="cats" data-keep="cats" aria-label="${L('Categories', 'ប្រភេទ')}">${cats().map(([v, i, text, h]) => `<button type="button" data-act="cat" data-arg="${v}" style="--hue:${HUE[h]}" aria-pressed="${!A.q && String(A.cat) === String(v)}">${icon(i, S.cats === 2 ? 23 : 19)}<span>${esc(text)}</span></button>`).join('')}</nav>`;
function shelf(o) {
    const scan = T().way === 'scan', folders = S.cats === 3 && !A.q && A.cat === 'all', list = found();
    const find = `<div class="finder"><label class="find">${icon(scan ? 'scan' : 'search', 21)}<input data-in="q" value="${esc(A.q)}" placeholder="${scan ? L('Scan, or type a name or barcode', 'ស្កេន ឬវាយឈ្មោះ ឬ barcode') : L('Search the menu', 'ស្វែងរកមុខម្ហូប')}" aria-label="${L('Search', 'ស្វែងរក')}" autocomplete="off">${A.q ? btn('unfind', L('Clear', 'លុប'), { icon: 'x', only: true, kind: 'quiet small' }) : ''}</label>${scan && POS.preview ? btn('trial', L('Try a scan', 'សាកស្កេន'), { icon: 'scan' }) : ''}</div>`;
    const quick = scan ? T().items.filter((it) => it.quick) : [];
    const body = folders ? `<div class="folders">${T().cats.map(([i, en, kh, h], n) => { const mine = T().items.filter((it) => it.cat === n && !it.hide); return `<button type="button" class="folder enter" style="--hue:${HUE[h]};--n:${n}" data-act="cat" data-arg="${n}"><span>${mine.slice(0, 3).map((it) => picture(it.pic)).join('')}</span><b>${esc(L(en, kh))}</b><small>${L(`${mine.length} products`, `${mine.length} មុខ`)}</small></button>`; }).join('')}</div>`
        : list.length ? `<div class="items">${list.map((it, i) => product(it, i, o)).join('')}</div>` : empty('search', L('Nothing found', 'រកមិនឃើញ'), L('Try another word, or part of the name.', 'សាកពាក្យផ្សេង ឬវាយតែផ្នែកខ្លះនៃឈ្មោះ។'), btn('unfind', L('Show everything', 'បង្ហាញទាំងអស់')));
    return `<div class="shelf">${find}${S.cats === 3 ? (folders ? '' : `<div class="crumb">${btn('cat', L('Categories', 'ប្រភេទ'), { icon: 'back', arg: 'all' })}<b>${A.q ? L('Search', 'ស្វែងរក') : esc(t(T().cats[A.cat]?.slice(1, 3) ?? ['All', 'ទាំងអស់']))}</b></div>`) : catBar()}<div class="shelf-body" data-keep="shelf">${body}</div>${quick.length && !A.q ? `<div class="keys-row">${quick.map((it) => `<button type="button" data-act="add" data-arg="${it.id}">${picture(it.pic)}<span>${esc(t(it.name))}</span><b class="num">${usd(it.price)}</b></button>`).join('')}</div>` : ''}</div>`;
}

/* ---------- The order ---------- */
const lineRow = (l, o) => {
    const it = item(l.id), w = words(l);
    return `<li class="line ${l.k === A.fresh ? 'is-new' : ''} ${l.sent ? 'is-sent' : ''}"><button type="button" class="line-name" data-act="edit" data-arg="${l.k}"><b>${esc(t(it.name))}</b>${w.length ? `<small>${esc(w.join(', '))}</small>` : ''}${l.note ? `<small class="noted">${icon('note', 14)}${esc(l.note)}</small>` : ''}${l.sent ? `<small class="sent">${icon('chef', 14)}${L('Sent', 'បានផ្ញើ')}</small>` : ''}</button>${l.sent || l.kg ? `<span class="qty num">${l.kg ? '' : `× ${l.qty}`}</span>` : step('qty', l.qty, l.k)}<b class="num sum">${usd(lineSum(l))}</b></li>`;
};
function cart(o) {
    const table = !!o?.table, n = o ? countOf(o) : 0, lines = o?.lines ?? [], fresh = o ? unsent(o).length : 0, big = S.cart === 3 && lines.length ? lines.find((l) => l.k === A.fresh) ?? lines[lines.length - 1] : null, held = D.orders.filter((x) => x.held).length;
    const head = `<header class="cart-head"><div><h2>${o ? titleOf(o) : L('New order', 'កុម្ម៉ង់ថ្មី')}</h2><small>${table ? L(`${o.guests} guests · since ${clock(o.at)}`, `ភ្ញៀវ ${o.guests} នាក់ · ម៉ោង ${clock(o.at)}`) : L(`${n} ${n === 1 ? 'item' : 'items'}`, `${n} មុខ`)}</small></div>
        ${btn('cartopen', L('Close the order', 'បិទ'), { icon: 'x', only: true, kind: 'quiet for-phone' })}${table ? btn('move', L('Move or join tables', 'ប្ដូរ ឬបញ្ចូលតុ'), { icon: 'move', only: true, kind: 'quiet', arg: o.id }) : btn('held', L('Orders on hold', 'កុម្ម៉ង់ទុកសិន'), { icon: 'pause', kind: 'quiet count-btn', extra: held ? '' : 'disabled' }).replace('</button>', `<em class="num">${held}</em></button>`)}${lines.length && !table ? btn('drop', L('Empty the order', 'លុបទាំងអស់'), { icon: 'trash', only: true, kind: 'quiet' }) : ''}</header>`;
    const where = !table && T().way !== 'scan' ? seg('to', o?.to ?? 'here', [['here', L('For here', 'ញ៉ាំនៅហាង'), 'seat'], ['away', L('Takeaway', 'ខ្ចប់យកទៅ'), 'bag']], L('Where', 'កន្លែង'), 'wide') : '';
    const hero = big ? `<div class="last ${big.k === A.fresh ? 'is-new' : ''}">${picture(item(big.id).pic)}<div><b>${esc(t(item(big.id).name))}</b><small>${esc(words(big).join(', ')) || '&nbsp;'}</small><strong class="num">${usd(lineSum(big))}</strong></div>${big.sent || big.kg ? '' : step('qty', big.qty, big.k)}</div>` : '';
    const body = lines.length ? `<ul class="lines" data-keep="cart">${(S.cart === 3 || T().way === 'scan' ? [...lines].reverse() : lines).filter((l) => l !== big).map((l) => lineRow(l, o)).join('')}</ul>` : `<div class="lines">${empty(T().way === 'scan' ? 'scan' : 'cart', L('Nothing here yet', 'មិនទាន់មានអ្វីទេ'), T().way === 'scan' ? L('Scan a barcode or press a product.', 'ស្កេន barcode ឬចុចលើទំនិញ។') : L('Press a picture to add it.', 'ចុចលើរូប ដើម្បីបន្ថែម។'))}</div>`;
    const due = o ? leftOf(o) : 0, off = o ? offOf(o) : 0, paid = o ? dueOf(o) - due : 0;
    const sums = `<dl class="sums">${off || paid ? `<div><dt>${L('Subtotal', 'សរុបរង')}</dt><dd class="num">${usd(subOf(o))}</dd></div>` : ''}${off ? `<div class="minus"><dt>${L('Discount', 'បញ្ចុះតម្លៃ')}${o.off.pct ? ` ${o.off.pct}%` : ''}</dt><dd class="num">−${usd(off)}</dd></div>` : ''}${paid ? `<div class="minus"><dt>${L('Already paid', 'បានបង់ហើយ')}</dt><dd class="num">−${usd(paid)}</dd></div>` : ''}<div class="total"><dt>${L('Total', 'សរុប')}${TWO ? `<small class="num">${riel(toRiel(due))}</small>` : ''}</dt><dd>${roll('cart', due, 'strong')}</dd></div></dl>`;
    const ask = S.role === 'waiter' ? btn('ask', o?.asked ? L('Bill is asked for', 'បានហៅគិតលុយ') : L('Ask for the bill', 'ហៅគិតលុយ'), { icon: 'bill', kind: 'primary grow', extra: !n || !table || o.asked || fresh ? 'disabled' : '' }) : btn('pay', L('Pay', 'គិតលុយ'), { icon: 'cash', kind: `primary grow big`, extra: !n || (table && fresh) ? 'disabled' : '' });
    const foot = table && !n ? `${btn('free', L('Guests left: free the table', 'ភ្ញៀវទៅវិញ៖ ដោះលែងតុ'), { icon: 'logout', kind: 'grow' })}` : table ? `${btn('send', fresh ? L(`Send to kitchen (${fresh})`, `ផ្ញើទៅផ្ទះបាយ (${fresh})`) : L('All sent', 'ផ្ញើអស់ហើយ'), { icon: 'chef', kind: fresh ? 'dark grow' : 'grow', extra: fresh ? '' : 'disabled' })}${ask}` : `${btn('hold', L('Hold', 'ទុកសិន'), { icon: 'pause', extra: n ? '' : 'disabled' })}${ask}`;
    return `<aside class="cart ${T().way}" aria-label="${L('Order', 'កុម្ម៉ង់')}">${head}${where}${hero}${body}<footer class="cart-foot">${sums}<div class="cart-do">${foot}</div></footer></aside>`;
}
PAGES.sell = () => {
    const o = cur(), n = o ? countOf(o) : 0;
    return `<section class="page sell ${T().way} ${A.cartOpen ? 'cart-open' : ''}">${shelf(o)}${cart(o)}<button type="button" class="cart-bar" data-act="cartopen"><em class="num">${n}</em><span>${o?.table ? titleOf(o) : L('See the order', 'មើលកុម្ម៉ង់')}</span>${roll('bar', o ? leftOf(o) : 0)}</button></section>`;
};

/* ---------- Choosing, weighing, changing ---------- */
SHEETS.choose = (x) => {
    const it = item(x.id), each = priceOf(it, x.pick), edit = x.line !== undefined, notes = T().notes;
    const groups = Object.keys(x.pick).map((g) => `<fieldset><legend>${esc(t(G[g].name))}</legend><div class="opts ${G[g].list.length > 3 ? 'many' : ''}">${G[g].list.map(([name, more], i) => `<button type="button" data-act="opt" data-arg="${g}:${i}" aria-pressed="${x.pick[g].includes(i)}"><span>${esc(t(name))}</span>${more ? `<small class="num">+${usd(more)}</small>` : ''}</button>`).join('')}</div></fieldset>`).join('');
    const code = T().way === 'scan' ? `<div class="code-line">${bars(it.code)}<span>${stockOf(it) === null ? '' : L(`${stockOf(it)} in stock`, `នៅសល់ ${stockOf(it)}`)}</span></div>` : '';
    return sheetBox(esc(t(it.name)), `<div class="choose"><div class="choose-pic">${picture(it.pic)}${code}</div><div>${it.set ? `<p class="muted">${esc(it.set.map(t).join(', '))}</p>` : ''}${groups}<fieldset><legend>${L('Note', 'ចំណាំ')}</legend><div class="opts">${notes.map((v) => `<button type="button" data-act="jot" data-arg="${esc(t(v))}" aria-pressed="${x.note === t(v)}"><span>${esc(t(v))}</span></button>`).join('')}</div><input class="input" maxlength="120" data-in="note" value="${esc(x.note)}" placeholder="${L('Or write it', 'ឬសរសេរ')}" aria-label="${L('Note', 'ចំណាំ')}"></fieldset></div></div>`,
        `${edit ? btn('remove', L('Remove', 'លុបចេញ'), { icon: 'trash', arg: x.line }) : ''}${step('many', x.qty, 'n', 1)}${btn('put', `${edit ? L('Save', 'រក្សាទុក') : L('Add', 'បន្ថែម')} · ${usd(each * x.qty)}`, { kind: 'primary grow big' })}`, 'wide');
};
SHEETS.weigh = (x) => {
    const it = item(x.id), kg = (+x.g || 0) / 1000;
    return sheetBox(esc(t(it.name)), `<div class="weigh"><div class="scale">${picture(it.pic)}<strong class="num">${kg.toFixed(3)}<small> kg</small></strong><span class="num">× ${usd(it.price)}/kg = <b>${usd(lineSum({ kg, price: it.price }))}</b></span>${POS.preview ? btn('onscale', L('Read the scale', 'អានពីជញ្ជីង'), { icon: 'scale' }) : ''}</div><div><p class="muted">${L('Weight in grams', 'ទម្ងន់គិតជាក្រាម')}</p>${pad('gram')}</div></div>`, btn('weighed', L('Add', 'បន្ថែម'), { kind: 'primary grow big', extra: kg ? '' : 'disabled' }), 'wide');
};
const WHY = [['Changed their mind', 'ភ្ញៀវប្ដូរចិត្ត'], ['Wrong dish', 'ច្រឡំម្ហូប'], ['Waited too long', 'ចាំយូរពេក']];
SHEETS.sentline = (x) => {
    const o = cur(), l = o.lines.find((y) => y.k === x.line);
    return sheetBox(L(`Cancel ${esc(t(item(l.id).name))}?`, `លុប ${esc(t(item(l.id).name))}?`), `<p>${L('The kitchen already has it, so a manager must agree.', 'ផ្ទះបាយបានទទួលហើយ ដូច្នេះត្រូវការអ្នកគ្រប់គ្រងអនុញ្ញាត។')}</p><fieldset><legend>${L('Why?', 'មូលហេតុ')}</legend><div class="opts">${WHY.map((v, i) => `<button type="button" data-act="why" data-arg="${i}" aria-pressed="${x.why === i}"><span>${t(v)}</span></button>`).join('')}</div></fieldset>`, `${btn('shut', L('Keep it', 'ទុកដដែល'))}${btn('cancelsent', L('Cancel the dish', 'លុបម្ហូប'), { kind: 'danger grow', extra: x.why === undefined ? 'disabled' : '' })}`);
};
SHEETS.held = () => sheetBox(L('Orders on hold', 'កុម្ម៉ង់ទុកសិន'), `<ul class="held">${D.orders.filter((o) => o.held).map((o) => `<li><button type="button" data-act="resume" data-arg="${o.id}"><span class="held-pics">${o.lines.slice(0, 3).map((l) => picture(item(l.id).pic)).join('')}</span><span><b>${titleOf(o)}</b><small>${esc(o.lines.map((l) => t(item(l.id).name)).join(', '))}</small></span><span class="held-end"><b class="num">${usd(dueOf(o))}</b><small>${minutes(since(o.at))}</small></span></button></li>`).join('')}</ul>`);
SHEETS.unknown = ({ code }) => sheetBox(L('This barcode is new', 'មិនស្គាល់ barcode នេះ'), `<div class="unknown">${bars(code)}</div><p>${L('Give it a name and a price to sell it now. The manager can finish it later.', 'ដាក់ឈ្មោះ និងតម្លៃ ដើម្បីលក់ភ្លាម។ អ្នកគ្រប់គ្រងអាចបំពេញបន្ថែមតាមក្រោយ។')}</p><div class="two"><label>${L('Name', 'ឈ្មោះ')}<input class="input" data-in="uname" autocomplete="off"></label><label>${L('Price', 'តម្លៃ')} (${SIGN})<input class="input num" data-in="uprice" inputmode="decimal" autocomplete="off"></label></div>`, `${btn('shut', L('Skip', 'រំលង'))}${btn('newitem', L('Add and sell', 'បន្ថែម និងលក់'), { kind: 'primary grow', arg: code })}`);
// A barcode as real bars (EAN-13), so a scanner can read it from the paper.
function bars(code) {
    if (!/^\d{13}$/.test(code)) return `<span class="ean"><b class="num">${esc(code)}</b></span>`;
    const A7 = '0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011'.split(' '), flip = (s) => s.replace(/./g, (c) => 1 - c), turn = (s) => [...flip(s)].reverse().join('');
    const how = 'LLLLLL LLGLGG LLGGLG LLGGGL LGLLGG LGGLLG LGGGLL LGLGLG LGLGGL LGGLGL'.split(' ')[+code[0]];
    const bits = `101${[...code.slice(1, 7)].map((d, i) => (how[i] === 'L' ? A7[d] : turn(A7[d]))).join('')}01010${[...code.slice(7)].map((d) => flip(A7[d])).join('')}101`;
    return `<span class="ean"><svg viewBox="-9 0 113 34" role="img" aria-label="${code}"><rect x="-9" width="113" height="34" fill="#fff"/>${[...bits].map((b, i) => (b === '1' ? `<rect x="${i}" y="2" width="1.020" height="30"/>` : '')).join('')}</svg><b class="num">${code}</b></span>`;
}

/* ---------- What happens ---------- */
// What the server is told about a line. Never the price: it looks that up itself.
const lineData = (o, l) => ({ order: o.id, k: l.k, item: l.id, qty: l.qty, grams: l.kg ? Math.round(l.kg * 1000) : 0, pick: l.pick, note: l.note });
function addLine(o, l) {
    const same = o.lines.find((x) => !x.sent && !x.kg && !l.kg && x.id === l.id && x.note === l.note && x.price === l.price && JSON.stringify(x.pick) === JSON.stringify(l.pick));
    if (same) same.qty += l.qty; else o.lines.push(l);
    A.fresh = (same ?? l).k; o.asked = false; push('line', lineData(o, same ?? l));
    clearTimeout(addLine.late); addLine.late = setTimeout(() => { A.fresh = null; }, 900);
}
function add(id, from, qty = 1) {
    const it = item(id), o = cur(), inside = o ? o.lines.filter((l) => l.id === id).reduce((a, l) => a + l.qty, 0) : 0;
    if (lacks(it, inside + qty)) { beep('no'); return toast(L(`${esc(t(it.name))}: none left`, `${esc(t(it.name))} អស់ហើយ`), 'alert'); }
    if (it.kg) return openSheet('weigh', { id, g: '' });
    if (it.opts?.length) return openSheet('choose', { id, pick: firstPick(it), qty, note: '' });
    const start = spot(from?.querySelector('.pic') ?? from);
    addLine(need(), mk(id, qty)); beep(); render(); fly(start, it);
}
// The picture, or only a dot (S.fly), flies from the product to its line in the order. Measure the start before render(): afterwards the pressed button is gone.
const spot = (e) => { const r = e?.getBoundingClientRect(); return r?.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, size: Math.min(r.width, r.height, 104) } : null; };
const landing = () => $(isPhone() ? '.cart-bar em' : '.cart .is-new');
function fly(a, it) {
    const to = landing();
    if (!to || still() || S.motion !== 'lively') return;
    if (!a || $$('.fly').length > 5) return to.classList.add('landed');
    const box = to.getBoundingClientRect(), pic = to.querySelector('.pic')?.getBoundingClientRect();
    const b = pic ? { x: pic.left + pic.width / 2, y: pic.top + pic.height / 2 } : { x: box.left + Math.min(30, box.width / 2), y: box.top + box.height / 2 };
    const far = Math.hypot(b.x - a.x, b.y - a.y), time = Math.max(400, Math.min(640, 340 + far * 0.34)), top = Math.max(a.size / 2 + 6, Math.min(a.y, b.y) - Math.min(84, 26 + far * 0.1));
    const el = document.createElement('span'), dot = S.fly === 'dot', [s0, s1, s2] = dot ? [0.5, 1.15, 0.7] : [0.92, 0.86, pic ? 0.8 : 0.36];
    el.className = dot ? 'fly dot' : 'fly'; if (!dot) el.style.setProperty('--size', `${a.size}px`); el.innerHTML = `<i>${dot ? '' : picture(it.pic)}</i>`; document.body.append(el);
    // Two movements at once make the curve: evenly sideways, up and then down.
    el.animate([{ transform: `translateX(${a.x}px)` }, { transform: `translateX(${b.x}px)` }], { duration: time, easing: 'cubic-bezier(.35, .05, .6, 1)', fill: 'forwards' });
    el.firstChild.animate([{ transform: `translateY(${a.y}px) scale(${s0})`, easing: 'cubic-bezier(.2, .7, .4, 1)' }, { transform: `translateY(${top}px) scale(${s1})`, offset: 0.4, easing: 'cubic-bezier(.55, 0, .75, .5)' }, { transform: `translateY(${b.y}px) scale(${s2})` }], { duration: time, fill: 'forwards' })
        .onfinish = () => { el.remove(); landing()?.classList.add('landed'); };
}
function scan(text) {
    const m = text.trim().match(/^(?:(\d{1,3})\s*[*x×]\s*)?([\w-]{4,20})$/), it = m && [...T().items, ...D.own].find((x) => x.code === m[2]);
    if (!it && !/^\d{4,14}$/.test(m?.[2] ?? '')) return false; // a word, not a barcode
    A.q = '';
    if (it) { $('.page.sell')?.classList.add('beam'); add(it.id, null, +(m[1] ?? 1)); if (!SH) toast(`${esc(t(it.name))} · ${usd(it.price)}`, 'scan'); else render(); } else { beep('no'); render(); openSheet('unknown', { code: m[2] }); }
    return true;
}
function sendToKitchen(o) {
    const list = unsent(o);
    if (!list.length) return;
    const id = uid();
    D.tickets.push({ id, order: o.id, table: o.table, no: o.no, to: o.table ? 'table' : o.to, at: new Date(), st: 'new', done: [], lines: list.map((l) => ({ k: l.k, id: l.id, qty: l.kg ? 1 : l.qty, words: l.pick, note: l.note })) });
    list.forEach((l) => { l.sent = true; });
    return id;
}
const nameOf = (x) => titleOf({ table: x.table, no: x.no });
