// A working day for the preview: open tables, waiting orders and a few paid bills, all invented.
function sampleDay() {
    Object.assign(D, { no: 23, billNo: 1040, box: { usd: 6000, khr: 100000 }, opened: back(195), closed: false, before: { usd: 6000, khr: 100000, count: { u20: 1, u10: 2, u5: 2, u1: 10, k20000: 2, k10000: 4, k5000: 2, k1000: 10 } } });
    const w = S.trade, sold = { restaurant: [[[5, 2], [16, 2]], [[1, 3], [15, 1], [17, 2]], [[9, 1], [8, 2], [19, 3]], [[7, 2], [18, 2]], [[22, 1]]], cafe: [[[1, 2], [14, 2]], [[2, 1]], [[6, 1], [16, 1]], [[3, 2], [15, 1]], [[10, 3]]], mart: [[[2, 4], [5, 2]], [[9, 1], [10, 2], [12, 1]], [[13, 1], [14, 2]], [[1, 6]], [[8, 1], [6, 5]]], clothes: [[[1, 2]], [[9, 1], [13, 1]], [[6, 1], [15, 3]], [[11, 1]], [[2, 1], [14, 1]]] }[w];
    sold.forEach((lines, i) => {
        const o = { lines: lines.map(([id, n]) => mk(id, n)), pays: [], off: i === 1 ? { pct: 10 } : null }, how = ['cash', 'qr', 'qr', 'card', 'cash'][i], total = dueOf(o), g = how === 'cash' ? Math.ceil(total / 1000) * 1000 : 0, gb = g ? giveBack({ c: g - total }, 'mix') : { usd: 0, khr: 0 };
        D.took[how] += total; D.box.usd += g - gb.usd; D.box.khr -= gb.khr;
        D.bills.unshift({ no: ++D.billNo, order: ++D.no - 6, table: w === 'restaurant' && i < 4 ? ['2', '5', 'G1', '3'][i] : null, to: 'here', at: back(170 - i * 31), by: { name: FOLK.sokha.name }, lines: o.lines.map((l) => ({ name: item(l.id).name, id: l.id, qty: l.qty, price: l.price, sum: lineSum(l), pick: l.pick })), sub: subOf(o), off: offOf(o), pct: o.off?.pct, total, pays: [{ how, cents: total, usd: g, khr: 0, back: gb }] });
    });
    const put = (lines, more = {}, st) => { const o = newOrder(more); o.lines = lines; if (st) { const list = lines.filter((l) => l.sent); D.tickets.push({ id: uid(), order: o.id, table: o.table, no: o.no, to: o.table ? 'table' : o.to, at: more.cooked ?? more.at, st, done: st === 'cook' ? [list[0].k] : [], lines: list.map((l) => ({ k: l.k, id: l.id, qty: l.qty, words: l.pick, note: l.note })) }); } return o; }, sent = { sent: true };
    if (w === 'restaurant') {
        put([mk(5, 2, {}, sent), mk(13, 1, {}, sent), mk(16, 2, {}, sent)], { table: '3', guests: 3, at: back(22), cooked: back(9) }, 'cook');
        put([mk(6, 1, {}, sent), mk(9, 1, {}, sent), mk(8, 3, {}, sent), mk(19, 2, {}, sent)], { table: '6', guests: 5, at: back(41), cooked: back(17) }, 'ready');
        put([mk(1, 2, {}, sent), mk(17, 2, {}, sent)], { table: '1', guests: 2, at: back(48), asked: true });
        put([mk(3, 2, {}, sent), mk(18, 2, {}, sent)], { table: 'G2', guests: 2, at: back(6), cooked: back(4) }, 'new');
        put([], { table: 'G3', guests: 4, at: back(2) });
        D.booked = { 7: { name: ['Family of eight', 'គ្រួសារ 8 នាក់'], at: '19:30' } };
    } else {
        const a = { cafe: () => [[mk(2, 1, { cup: [1] }), mk(14, 1)], [mk(10, 2)]], mart: () => [[mk(9, 1), mk(10, 2)]], clothes: () => [[mk(9, 1)]] }[w]();
        a.forEach((lines, i) => put(lines, { held: true, at: back(4 + i * 5) }));
        if (w === 'cafe') for (const [lines, st, m] of [[[mk(1, 2, {}, sent), mk(18, 1, {}, sent)], 'ready', 7], [[mk(6, 1, { cup: [2] }, sent)], 'cook', 4], [[mk(12, 1, {}, sent), mk(3, 1, {}, sent)], 'new', 1]]) { const o = put(lines, { at: back(m), to: m === 4 ? 'away' : 'here' }, st); D.orders = D.orders.filter((x) => x !== o); }
        const o = newOrder(); D.draft = o.id; o.lines = { cafe: () => [mk(1, 1, { cup: [1] })], mart: () => [mk(2, 2), mk(5, 1), { ...mk(17, 1), kg: 0.845 }], clothes: () => [mk(1, 1)] }[w]();
    }
}
