// Tables: cards, a plan from above, or a room. The three draw the same tables from the same numbers.
const STATE = { free: ['Free', 'ទំនេរ', 'ok', 'check'], held: ['Reserved', 'បានកក់', 'off', 'clock'], seated: ['Seated', 'មានភ្ញៀវ', 'info', 'user'], cooking: ['Cooking', 'កំពុងធ្វើ', 'warn', 'flame'], ready: ['Food ready', 'ម្ហូបរួចរាល់', 'go', 'bell'], bill: ['Wants the bill', 'ហៅគិតលុយ', 'hot', 'bill'] };
const orderAt = (code) => D.orders.find((o) => o.table === code);
const stateOf = ([code]) => {
    const o = orderAt(code), mine = o && D.tickets.filter((x) => x.order === o.id && x.st !== 'gone');
    return !o ? (D.booked[code] ? 'held' : 'free') : o.asked ? 'bill' : mine.some((x) => x.st === 'ready') ? 'ready' : mine.length ? 'cooking' : 'seated';
};
const chip = (st) => `<span class="chip ${STATE[st][2]}">${icon(STATE[st][3], 15)}${t(STATE[st])}</span>`;
// Size of a table on a floor of 100 × 70, and where its chairs stand.
const sizeOf = ([, , seats, , , round]) => (round ? (seats > 2 ? [12, 12] : [9, 9]) : [{ 2: 9, 4: 13, 6: 18 }[seats] ?? 23, 10]);
function chairs(tb) {
    const [w, h] = sizeOf(tb), n = tb[2];
    if (tb[5]) return Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + (n === 2 ? 0 : Math.PI / 4); return [Math.cos(a) * (w / 2 + 3), Math.sin(a) * (h / 2 + 3)]; });
    const side = Math.ceil(n / 2);
    return Array.from({ length: n }, (_, i) => { const k = Math.floor(i / 2); return [((k + 0.5) / side - 0.5) * w, (i % 2 ? 1 : -1) * (h / 2 + 3)]; });
}
const shown = () => T().tables.filter((tb) => A.area === 'all' || tb[1] === +A.area);
const say = (tb) => { const st = stateOf(tb), o = orderAt(tb[0]); return `${L('Table', 'តុ')} ${tb[0]}, ${t(STATE[st])}${o ? `, ${usd(dueOf(o))}` : ''}`; };
const pressed = (tb) => `data-act="table" data-arg="${tb[0]}" aria-label="${esc(say(tb))}"`;

const floorCards = (list) => `<div class="tcards">${list.map((tb, i) => {
    const st = stateOf(tb), o = orderAt(tb[0]);
    return `<button type="button" class="tcard ${STATE[st][2]} enter" style="--n:${i}" ${pressed(tb)}><span class="tc-top"><b>${tb[0]}</b><small>${o ? L(`${o.guests} of ${tb[2]} seats`, `${o.guests}/${tb[2]} កៅអី`) : L(`${tb[2]} seats`, `${tb[2]} កៅអី`)}</small></span>${chip(st)}<span class="tc-end">${o ? `<strong class="num">${usd(dueOf(o))}</strong><small>${icon('clock', 14)}${minutes(since(o.at))}</small>` : st === 'held' ? `<strong>${D.booked[tb[0]].at}</strong><small>${esc(t(D.booked[tb[0]].name))}</small>` : `<small>${L('Tap to start an order', 'ចុចដើម្បីកុម្ម៉ង់')}</small>`}</span></button>`;
}).join('')}</div>`;

function floorMap(list) {
    const draw = (tb, i) => {
        const [code, , , px, py, round] = tb, [w, h] = sizeOf(tb).map((v) => v * 10), x = px * 10, y = py * 7, st = stateOf(tb), o = orderAt(code);
        return `<g class="spot ${STATE[st][2]} enter" style="--n:${i}" role="button" tabindex="0" ${pressed(tb)}><g transform="translate(${x} ${y})"><rect x="${-w / 2 - 52}" y="${-h / 2 - 52}" width="${w + 104}" height="${h + 104}" fill="transparent"/>${chairs(tb).map(([a, b], k) => `<rect class="chair ${o && k < o.guests ? 'on' : ''}" x="${a * 10 - 17}" y="${b * 10 - 17}" width="34" height="34" rx="11"/>`).join('')}${round ? `<circle class="top" r="${w / 2}"/>` : `<rect class="top" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="16"/>`}<text class="code" y="${o || st === 'held' ? -3 : 11}">${code}</text>${o ? `<text class="sub" y="25">${st === 'bill' ? usd(dueOf(o)) : minutes(since(o.at))}</text>` : st === 'held' ? `<text class="sub" y="25">${D.booked[code].at}</text>` : ''}</g></g>`;
    };
    const areas = A.area === 'all' ? T().areas.map((_, i) => i) : [+A.area];
    return `<div class="plans">${areas.map((a) => `<figure class="plan"><figcaption>${esc(t(T().areas[a]))}</figcaption><svg viewBox="0 0 1000 640" preserveAspectRatio="xMidYMid meet">${T().areas[a][2] === 'garden' ? '<g class="deco"><circle cx="956" cy="560" r="46"/><circle cx="902" cy="598" r="30"/><circle cx="968" cy="488" r="26"/></g>' : a ? '' : `<g class="deco"><rect x="150" y="575" width="320" height="44" rx="14"/></g><text class="deco-text" x="310" y="604">${L('Counter', 'បញ្ជរ')}</text>`}${list.filter((tb) => tb[1] === a).map(draw).join('')}</svg></figure>`).join('')}</div>`;
}

// The room: the same floor seen from a corner. Everything is a block with three sides.
const K = 4.4, P = (x, y, z = 0) => [((x - y) * K + 330).toFixed(1), ((x + y) * K * 0.5 + 112 - z).toFixed(1)];
const poly = (pts, fill, cls = '') => `<polygon class="${cls}" points="${pts.map((p) => p.join(',')).join(' ')}" style="fill:${fill}"/>`;
function block(x, y, w, d, z, h, c, cls = '') {
    const [a, b, e, f] = [x - w / 2, x + w / 2, y - d / 2, y + d / 2], up = z + h;
    return poly([P(a, f, z), P(b, f, z), P(b, f, up), P(a, f, up)], `color-mix(in oklab, ${c} 86%, #000)`) + poly([P(b, e, z), P(b, f, z), P(b, f, up), P(b, e, up)], `color-mix(in oklab, ${c} 72%, #000)`) + poly([P(a, e, up), P(b, e, up), P(b, f, up), P(a, f, up)], c, cls);
}
function drum(x, y, r, z, h, c) { const [cx, cy] = P(x, y, z), rx = r * K * 1.38, ry = rx / 2; return `<path d="M${cx - rx} ${cy - h}v${h}a${rx} ${ry} 0 0 0 ${rx * 2} 0v${-h}Z" style="fill:color-mix(in oklab, ${c} 76%, #000)"/><ellipse cx="${cx}" cy="${cy - h}" rx="${rx}" ry="${ry}" style="fill:${c}"/>`; }
const SKIN = ['#e9b48c', '#c98d63', '#f0c6a2'], CLOTH = ['var(--c0)', 'var(--c1)', 'var(--c2)', 'var(--c3)', '#8b6fc4'];
function guest(x, y, k) { const [cx, cy] = P(x, y, 9); return `<g class="guest" style="--k:${k}"><path d="M${cx - 8} ${+cy + 3}c0-14 3-19 8-19s8 5 8 19c-4 4-12 4-16 0Z" style="fill:${CLOTH[k % 5]}"/><circle cx="${cx}" cy="${cy - 21}" r="6.500" fill="${SKIN[k % 3]}"/><path d="M${cx - 6.500} ${cy - 21}a6.500 6.500 0 0 1 13 0c-3-3-10-3-13 0Z" fill="#2c211c"/></g>`; }
function floorRoom(list) {
    const area = A.area === 'all' ? 0 : +A.area, garden = T().areas[area]?.[2] === 'garden', W = 100, H = 66;
    const tiles = Array.from({ length: 10 }, (_, i) => Array.from({ length: 7 }, (__, j) => ((i + j) % 2 ? '' : poly([P(i * 10, j * 9.43), P(i * 10 + 10, j * 9.43), P(i * 10 + 10, j * 9.43 + 9.43), P(i * 10, j * 9.43 + 9.43)], 'var(--tile-2)'))).join('')).join('');
    const plant = (x, y) => { const [cx, cy] = P(x, y, 12); return drum(x, y, 1.8, 0, 13, '#b7693f') + [[-9, -6, 10], [8, -8, 11], [0, -18, 12], [-3, -5, 9]].map(([a, b, r], i) => `<circle cx="${+cx + a}" cy="${+cy + b}" r="${r}" fill="${['#3f8f4d', '#57a75f', '#6dbb6d', '#2f7a41'][i]}"/>`).join(''); };
    const wall = garden ? poly([P(0, H), P(0, 0), P(0, 0, 26), P(0, H, 26)], '#6a9c5f') + poly([P(0, 0), P(W, 0), P(W, 0, 26), P(0, 0, 26)], '#7bb06d') : poly([P(0, H), P(0, 0), P(0, 0, 92), P(0, H, 92)], 'var(--wall)') + poly([P(0, 0), P(W, 0), P(W, 0, 92), P(0, 0, 92)], 'var(--wall-2)') + [14, 40, 66].map((x) => poly([P(x, 0, 34), P(x + 17, 0, 34), P(x + 17, 0, 76), P(x, 0, 76)], 'var(--glass)')).join('') + poly([P(0, 46, 0), P(0, 58, 0), P(0, 58, 62), P(0, 46, 62)], 'color-mix(in oklab, var(--brand) 70%, #3a2418)');
    const things = list.filter((tb) => tb[1] === area).map((tb) => [tb, tb[3], tb[4] * 0.66]);
    const drawn = things.sort((a, b) => a[1] + a[2] - b[1] - b[2]).map(([tb, x, y], n) => {
        const st = stateOf(tb), o = orderAt(tb[0]), [w, h] = sizeOf(tb), seats = chairs(tb), c = `var(--st-${STATE[st][2]})`, [tx, ty] = P(x, y, 25);
        const one = ([a, b], k) => block(x + a, y + b, 3.6, 3.6, 0, 9, 'var(--wood)') + (o && k < o.guests ? guest(x + a, y + b, k + n) : '');
        const behind = seats.map((s, k) => [s, k]).filter(([s]) => s[0] + s[1] < 0.01), before = seats.map((s, k) => [s, k]).filter(([s]) => s[0] + s[1] >= 0.01);
        const food = o && o.lines.some((l) => l.sent) ? Array.from({ length: Math.min(4, o.guests) }, (_, k) => { const [fx, fy] = P(x + ((k % 2) - 0.5) * w * 0.5, y + (k < 2 ? -0.22 : 0.22) * h, 24); return `<ellipse cx="${fx}" cy="${fy}" rx="8" ry="4" fill="#fff"/><ellipse cx="${fx}" cy="${fy - 1}" rx="5" ry="2.400" style="fill:${CLOTH[(k + n) % 5]}"/>`; }).join('') : '';
        const wide = tb[0].length * 9 + 30;
        return `<g class="spot3 enter" style="--n:${n}" role="button" tabindex="0" ${pressed(tb)}>${behind.map(([s, k]) => one(s, k)).join('')}${tb[5] ? drum(x, y, 1, 0, 19, 'var(--wood)') + drum(x, y, w / 2, 19, 5, c) : block(x, y, 2.500, 2.500, 0, 19, 'var(--wood)') + block(x, y, w, h, 19, 5, c, 'lit')}${food}${before.map(([s, k]) => one(s, k)).join('')}<g class="flag" transform="translate(${tx} ${ty - 42})"><rect x="${-wide / 2}" y="-15" width="${wide}" height="28" rx="14"/><circle cx="${-wide / 2 + 14}" cy="-1" r="5" style="fill:${c}"/><text x="${7}" y="4.500">${tb[0]}</text></g></g>`;
    }).join('');
    const [cx, cy] = P(78, 5, 34);
    const bar = garden ? '' : block(86, 5, 24, 5, 0, 30, 'color-mix(in oklab, var(--brand) 62%, #6a4a33)') + block(86, 5, 26, 6.500, 30, 3, 'var(--wood)');
    return `<div class="room" data-keep="room"><svg viewBox="0 0 776 494" preserveAspectRatio="xMidYMid meet">${poly([P(0, 0), P(W, 0), P(W, H), P(0, H)], garden ? '#cfe3bd' : 'var(--tile)')}${garden ? '' : tiles}${wall}${poly([P(0, H, 0), P(W, H, 0), P(W, H, -9), P(0, H, -9)], 'var(--edge)')}${poly([P(W, 0, 0), P(W, H, 0), P(W, H, -9), P(W, 0, -9)], 'var(--edge-2)')}${bar}${plant(5, 5)}${garden ? plant(34, 4) + plant(64, 4) + plant(95, 5) : ''}${drawn}${plant(96, 60)}</svg></div>`;
}
const PAGES = {};
PAGES.tables = () => {
    const list = shown(), all = T().tables, n = (st) => all.filter((tb) => stateOf(tb) === st).length;
    const areas = [...(S.floor === 3 ? [] : [['all', L('All', 'ទាំងអស់')]]), ...T().areas.map((a, i) => [i, esc(t(a))])];
    return `<section class="page floor"><header class="page-head">${seg('area', S.floor === 3 && A.area === 'all' ? 0 : A.area, areas, L('Area', 'តំបន់'))}<ul class="legend">${Object.keys(STATE).map((st) => `<li class="${STATE[st][2]}"><i></i>${t(STATE[st])}<b class="num">${n(st)}</b></li>`).join('')}</ul></header><div class="floor-body" data-keep="floor">${[floorCards, floorMap, floorRoom][S.floor - 1](list)}</div></section>`;
};
SHEETS.seat = ({ code, n }) => {
    const tb = T().tables.find((x) => x[0] === code), b = D.booked[code];
    return sheetBox(`${L('Table', 'តុ')} ${code}`, `${b ? `<p class="note-line">${icon('clock', 18)}${L(`Reserved for ${esc(t(b.name))} at ${b.at}`, `កក់ឱ្យ ${esc(t(b.name))} ម៉ោង ${b.at}`)}</p>` : ''}<h3>${L('How many guests?', 'ភ្ញៀវប៉ុន្មាននាក់?')}</h3><div class="counts">${Array.from({ length: tb[2] }, (_, i) => `<button type="button" data-act="guests" data-arg="${i + 1}" aria-pressed="${n === i + 1}">${i + 1}</button>`).join('')}</div>`,
        `${b ? btn('unbook', L('Remove reservation', 'លុបការកក់'), { arg: code }) : btn('booking', L('Reserve for later', 'កក់ទុក'), { icon: 'clock', arg: code })}${btn('start', L('Start order', 'ចាប់ផ្ដើមកុម្ម៉ង់'), { icon: 'utensils', kind: 'primary', arg: code })}`);
};
SHEETS.booking = ({ code }) => sheetBox(L(`Reserve table ${code}`, `កក់តុ ${code}`), `<div class="two"><label>${L('Name', 'ឈ្មោះ')}<input class="input" data-in="bname" maxlength="60" autocomplete="off"></label><label>${L('Time', 'ម៉ោង')}<input class="input num" type="time" data-in="btime" value="${two(Math.min(23, new Date().getHours() + 1))}:00"></label></div>`, `${btn('shut', L('Cancel', 'បោះបង់'))}${btn('book', L('Reserve', 'កក់ទុក'), { icon: 'check', kind: 'primary grow', arg: code })}`);
SHEETS.move = ({ from }) => {
    const o = D.orders.find((x) => x.id === from);
    return sheetBox(L(`Move table ${o.table} to`, `ប្ដូរតុ ${o.table} ទៅ`), `<div class="moves">${T().tables.filter((tb) => tb[0] !== o.table && !D.booked[tb[0]]).map((tb) => { const st = stateOf(tb); return `<button type="button" data-act="moveto" data-arg="${tb[0]}" class="${STATE[st][2]}"><b>${tb[0]}</b><small>${st === 'free' ? L(`${tb[2]} seats`, `${tb[2]} កៅអី`) : L('Join this bill', 'បញ្ចូលគ្នា')}</small></button>`; }).join('')}</div>`);
};
