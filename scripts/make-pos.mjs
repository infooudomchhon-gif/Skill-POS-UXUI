// Choices and products in, a working till out.
//   node make-pos.mjs new <folder> [--choices "<text of Copy my choices>"] [--set 1-6] [--trade restaurant|cafe|mart|clothes] [--name "…"] [--langs en,km]
//   node make-pos.mjs build <folder>
//   node make-pos.mjs php <folder>       adds the small PHP server and connects the till to it
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { APP, CSS, JS, SKILL, choices, fonts, forms, icons, photos, read, samples, slug } from './lib/app.mjs';

const LOOKS = ['look', 'tone', 'mode', 'font', 'motion', 'fly', 'photos', 'touch', 'hand'], ROLES = ['cashier', 'waiter', 'kitchen', 'manager'], WAYS = ['tables', 'quick', 'scan'], PICTURE = /^[\w./-]+\.(webp|jpe?g|png|svg|avif)$/i;
const stop = (text) => { throw Object.assign(new Error(text), { told: true }); }, one = (list) => list.join(', ');
const cents = (v) => Math.round(v * 100), money = (c) => c / 100;

/* ---------- new ---------- */
// "POS. How we sell: Café · Look: Soft · … · Order on the right / Sign in: 3 (…) · Menu: 3 (…)": the text the preview copies.
export function readChoices(text) {
    const { T, PARTS } = choices(), out = {}, parts = text.replace(/^\s*POS\.\s*/i, '').split(/[·\n]/).map((x) => x.trim()).filter(Boolean), unknown = [];
    const find = (k, word) => Object.keys(T[k][1]).find((v) => T[k][1][v][0].toLowerCase() === word.toLowerCase() || v === word.toLowerCase());
    const names = { 'how we sell': 'trade', look: 'look', colour: 'tone', color: 'tone', font: 'font', pictures: 'photos', animation: 'motion', 'flies to the order': 'fly', buttons: 'touch' };
    for (const p of parts) {
        const [label, value = ''] = p.split(/:\s*/), part = Object.keys(PARTS).find((k) => PARTS[k][1].toLowerCase() === label.toLowerCase()), group = names[label.toLowerCase()], n = parseInt(value, 10), side = p.match(/^order on the (left|right)$/i);
        if (part && n >= 1 && n <= PARTS[part][0]) out[part] = n;
        else if (group && find(group, value)) out[group] = find(group, value);
        else if (side) out.hand = side[1].toLowerCase();
        else if (find('mode', p)) out.mode = find('mode', p);
        else unknown.push(p);
    }
    if (unknown.length) stop(`These choices were not understood: ${one(unknown)}`);
    return out;
}
export function create({ choices: text, set, trade, name, langs = ['en', 'km'] }) {
    const S = samples(), { SETS } = choices(); set ??= Math.max(0, SETS.findIndex((x) => x[1].trade === trade)) + 1;
    const base = SETS[set - 1]?.[1] ?? stop(`--set is a number from 1 to ${SETS.length}`);
    const { trade: own, ...look } = { photos: 'real', fly: 'picture', touch: 'normal', hand: 'right', ...base, ...(text && readChoices(text)) }, key = trade ?? own, t = S.TRADES[key] ?? stop(`--trade is one of: ${one(Object.keys(S.TRADES))}`), have = photos();
    const used = [...new Set(t.items.flatMap((i) => i.opts))];
    return {
        choices: look, langs, api: '', name: name ? [name, name] : t.name, icon: t.icon, logo: '', way: t.way, kitchen: !!t.kitchen,
        rate: S.RATE, sign: S.POS.sign, tax: t.tax, maxDiscount: S.POS.maxOff, stockBlocks: true, qr: '',
        receipt: S.POS.receipt,
        poster: { title: t.poster[0], text: t.poster[1], photo: `img/${t.poster[3]}.webp` },
        quickNotes: t.notes,
        options: Object.fromEntries(used.map((g) => { const { list, name: n, one: o, first, quiet, label } = S.G[g]; return [g, { name: n, ...(o && { one: true, usual: first ?? 0 }), ...(quiet && { quiet: true }), ...(label && { label: true }), list: list.map(([w, more]) => [w[0], w[1], money(more)]) }]; })),
        categories: t.cats.map(([icon, en, km, colour]) => [en, km, icon, colour]),
        products: t.items.map((i) => ({ id: i.id, name: i.name, category: i.cat, price: money(i.price), ...(i.opts.length && { options: i.opts }), ...(have.includes(slug(i.name[0])) && { photo: `img/${slug(i.name[0])}.webp` }), draw: i.pic.slice(), ...(i.set && { set: i.set }), ...(i.was && { was: money(i.was) }), ...(i.kg && { byWeight: true }), ...(i.quick && { key: true }), ...(i.stock !== undefined && { stock: i.stock }), ...(i.out && { soldOut: true }) })),
        areas: t.areas ?? [], tables: (t.tables ?? []).map(([code, area, seats, x, y, r]) => ({ code, area, seats, x, y, ...(r && { round: true }) })),
        staff: Object.values(S.FOLK).filter((p) => (t.kitchen || p.role !== 'kitchen') && (t.way === 'tables' || p.role !== 'waiter')).map(({ name: n, role, pin }) => ({ name: n, role, pin })),
    };
}
// One product, table or person on a line: easy to read and to change.
export const written = (j) => `{\n${Object.entries(j).map(([k, v]) => `  ${JSON.stringify(k)}: ${Array.isArray(v) && v.length && typeof v[0] === 'object' ? `[\n${v.map((x) => `    ${line(x)}`).join(',\n')}\n  ]` : k === 'options' ? `{\n${Object.entries(v).map(([n, x]) => `    ${JSON.stringify(n)}: ${line(x)}`).join(',\n')}\n  }` : line(v)}`).join(',\n')}\n}\n`;
const line = (v) => (Array.isArray(v) ? `[${v.map(line).join(', ')}]` : v && typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${line(x)}`).join(', ')} }` : JSON.stringify(v));

/* ---------- colours of the client ---------- */
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), hex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`, mix = (a, b, p) => a.map((v, i) => v * p + b[i] * (1 - p));
const light = (c) => { const [r, g, b] = c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const WHITE = [255, 255, 255], BLACK = [0, 0, 0];
const until = (c, to, ok) => { for (let p = 1; p > 0; p -= 0.02) { const x = mix(c, to, p); if (ok(x)) return x; } return to; };
export function brandCss(value) {
    const own = rgb(value), pale = contrast(own, WHITE) < 3, notes = [];
    // A pale brand colour keeps its place and gets dark letters. Any other one gets white letters, a little darker when it has to be.
    const brand = pale ? own : until(own, BLACK, (x) => contrast(x, WHITE) >= 4.6), on = pale ? [24, 20, 16] : WHITE;
    if (hex(brand) !== value.toLowerCase()) notes.push(`${value} is made a little darker on buttons (${hex(brand)}), or white letters on it would be hard to read.`);
    const soft = mix(own, WHITE, 0.13), ink = until(own, BLACK, (x) => contrast(x, soft) >= 5 && contrast(x, [238, 238, 238]) >= 5), deep = pale ? mix(brand, BLACK, 0.9) : mix(brand, BLACK, 0.84);
    const night = pale ? own : until(mix(brand, WHITE, 0.94), BLACK, (x) => contrast(x, WHITE) >= 4.6), inkNight = until(own, WHITE, (x) => contrast(x, mix(own, [32, 30, 32], 0.32)) >= 5 && contrast(x, [58, 58, 62]) >= 5);
    return { notes, brand: hex(brand), css: `/* The colour of the business, made from ${value}. */\n[data-tone='own'] { --brand: ${hex(brand)}; --brand-2: ${hex(deep)}; --ink: ${hex(ink)}; --soft: ${hex(soft)}; --on: ${hex(on)}; }\n[data-mode='dark'][data-tone='own'] { --brand: ${hex(night)}; --brand-2: ${hex(mix(night, pale ? BLACK : WHITE, 0.92))}; --ink: ${hex(inkNight)}; --soft: color-mix(in oklab, var(--brand) 32%, var(--sf)); }\n` };
}

/* ---------- checking what somebody typed ---------- */
export function problems(j, folder = '') {
    const out = [], { T, PARTS } = choices(), I = icons(), F = forms(), add = (x) => out.push(x);
    const pair = (v, at) => { if (!Array.isArray(v) || v.length < 2 || v.slice(0, 2).some((x) => typeof x !== 'string' || !x.trim())) add(`${at} must be ["English", "Khmer"]`); };
    const file = (v, at) => { if (!v) return; if (!PICTURE.test(v) || v.includes('..') || v.startsWith('/')) add(`${at}: "${v}" is not a picture file inside the folder (webp, jpg, png, svg, avif; letters without accents, no spaces)`); else if (folder && !existsSync(join(folder, v))) add(`${at}: ${v} was not found in ${folder}`); };
    const price = (v, at) => { if (typeof v !== 'number' || v < 0 || v > 1e6 || Math.abs(v * 100 - Math.round(v * 100)) > 1e-6) add(`${at} is a price with at most two decimals, such as 3.5`); };
    if (/[<>]/.test(JSON.stringify(j))) add('Text may not hold < or >');
    // "fly" is newer than the first tills: without it the picture flies.
    for (const k of LOOKS) if (!(k === 'fly' && j.choices?.fly === undefined) && !T[k][1][j.choices?.[k]] && !(k === 'tone' && /^#[0-9a-f]{6}$/i.test(j.choices?.tone))) add(`choices.${k} is one of: ${one(Object.keys(T[k][1]))}${k === 'tone' ? ', or your own colour such as "#1a5fb4"' : ''}`);
    for (const [k, [n]] of Object.entries(PARTS)) if (!(Number.isInteger(j.choices?.[k]) && j.choices[k] >= 1 && j.choices[k] <= n)) add(`choices.${k} is a number from 1 to ${n}`);
    if (!j.langs?.length || j.langs.some((l) => !['en', 'km'].includes(l))) add('langs holds "en", "km" or both');
    if (!WAYS.includes(j.way)) add(`way is one of: ${one(WAYS)}`);
    if (!I.includes(j.icon)) add(`icon: there is no "${j.icon}". Icons: ${one(I)}`);
    if (!(j.rate === 0 || (j.rate >= 1000 && j.rate <= 20000))) add('rate is how many riel one dollar is, such as 4100, or 0 for one currency only');
    if (typeof j.sign !== 'string' || !j.sign || j.sign.length > 4) add('sign is the money sign, such as "$"');
    if (j.rate && j.sign !== '$') add('riel is only counted beside "$": set rate to 0 for another currency');
    if (j.cashNotes && (!Array.isArray(j.cashNotes) || !j.cashNotes.length || j.cashNotes.some((n, i, a) => !(n > 0) || (i && n >= a[i - 1])))) add('cashNotes are the notes and coins, the largest first, such as [100, 50, 20, 10, 5, 1, 0.25]');
    if (!(j.tax >= 0 && j.tax <= 50)) add('tax is a percentage inside the price, 0 for none');
    if (!(j.maxDiscount >= 0 && j.maxDiscount <= 100)) add('maxDiscount is the percentage a cashier may give without a manager');
    pair(j.name, 'name'); pair(j.poster?.title, 'poster.title'); pair(j.poster?.text, 'poster.text'); pair(j.receipt?.thanks, 'receipt.thanks'); if (!Array.isArray(j.receipt?.address)) add('receipt.address must be ["English", "Khmer"]');
    file(j.logo, 'logo'); file(j.qr, 'qr'); file(j.poster?.photo, 'poster.photo'); j.quickNotes?.forEach((n, i) => pair(n, `quickNotes[${i}]`));
    for (const [k, g] of Object.entries(j.options ?? {})) {
        if (!/^\w{1,20}$/.test(k)) add(`options: the name "${k}" may only hold letters and numbers`); pair(g.name, `options.${k}.name`);
        if (!g.list?.length) add(`options.${k}.list is empty`); g.list?.forEach((x, i) => { pair(x, `options.${k}.list[${i}]`); price(x[2], `options.${k}.list[${i}], the third value,`); });
        if (g.one && !(Number.isInteger(g.usual ?? 0) && g.list?.[g.usual ?? 0])) add(`options.${k}.usual is the place of the usual choice, counted from 0`);
    }
    if (!j.categories?.length) add('categories: at least one'); j.categories?.forEach((c, i) => { pair(c, `categories[${i}]`); if (!I.includes(c[2])) add(`categories[${i}]: there is no icon "${c[2]}". Icons: ${one(I)}`); if (![0, 1, 2, 3].includes(c[3])) add(`categories[${i}] ends with a colour from 0 to 3`); });
    if (!j.products?.length) add('products: at least one'); const ids = new Set(), codes = new Set();
    j.products?.forEach((p, i) => {
        const at = `products[${i}] (${p.name?.[0] ?? '?'})`; pair(p.name, `${at}: name`); price(p.price, `${at}: price`); if (p.was !== undefined) price(p.was, `${at}: was`);
        if (!Number.isInteger(p.id) || p.id < 1 || p.id > 999999) add(`${at}: id is a whole number from 1 to 999999`); else if (ids.has(p.id)) add(`${at}: id ${p.id} is used twice`); ids.add(p.id);
        if (!(Number.isInteger(p.category) && j.categories?.[p.category])) add(`${at}: category is the place of a category, counted from 0`);
        for (const g of p.options ?? []) if (!j.options?.[g]) add(`${at}: there is no option group "${g}"`);
        if (p.byWeight && p.options?.length) add(`${at}: sold by weight, so it cannot have options`);
        if (p.code !== undefined && (typeof p.code !== 'string' || !/^[\w-]{4,20}$/.test(p.code))) add(`${at}: code is the barcode as text, 4 to 20 letters or digits`); else if (p.code && codes.has(p.code)) add(`${at}: barcode ${p.code} is used twice`); codes.add(p.code);
        if (p.stock !== undefined && !Number.isInteger(p.stock)) add(`${at}: stock is a whole number; leave it out when it is not counted`);
        if (p.draw && !F.includes(p.draw[0])) add(`${at}: there is no drawing "${p.draw[0]}". Drawings: ${one(F)}`); if (p.photo) file(p.photo, `${at}: photo`); p.set?.forEach((x) => pair(x, `${at}: set`));
    });
    if (j.way === 'tables') {
        if (!j.areas?.length) add('areas: at least one'); j.areas?.forEach((a, i) => pair(a, `areas[${i}]`)); if (!j.tables?.length) add('tables: at least one'); const names = new Set();
        j.tables?.forEach((x, i) => { const at = `tables[${i}] (${x.code})`; if (typeof x.code !== 'string' || !/^[\w-]{1,6}$/.test(x.code)) add(`${at}: code is 1 to 6 letters or digits`); if (names.has(x.code)) add(`${at}: this code is used twice`); names.add(x.code); if (!j.areas?.[x.area]) add(`${at}: area is the place of an area, counted from 0`); if (!(Number.isInteger(x.seats) && x.seats >= 1 && x.seats <= 20)) add(`${at}: seats is 1 to 20`); for (const k of ['x', 'y']) if (x[k] !== undefined && !(x[k] >= 0 && x[k] <= 100)) add(`${at}: ${k} is a place on the floor in percent; leave x and y out and the build places the table`); });
    }
    if (!j.api) { const pins = new Set(); if (!j.staff?.length) add('staff: at least one person, as long as "api" is empty'); j.staff?.forEach((p, i) => { pair(p.name, `staff[${i}]: name`); if (!ROLES.includes(p.role)) add(`staff[${i}]: role is one of: ${one(ROLES)}`); if (!/^\d{4}$/.test(p.pin ?? '')) add(`staff[${i}]: pin is four digits as text; it is only for trying`); if (pins.has(p.pin)) add(`staff[${i}]: this PIN is used twice`); pins.add(p.pin); }); }
    return out;
}
// What a client would see that is still invented.
export function stillSample(j) {
    const S = samples(), all = Object.values(S.TRADES), same = (a, b) => JSON.stringify(a) === JSON.stringify(b), out = [];
    if (all.some((t) => same(t.name, j.name))) out.push('name'); if (same(j.receipt.address, S.POS.receipt.address)) out.push('receipt.address'); if (all.some((t) => same(t.poster[0], j.poster.title))) out.push('poster');
    const n = j.products.filter((p) => all.some((t) => t.items.some((i) => same(i.name, p.name) && i.price === cents(p.price)))).length; if (n) out.push(`products (${n} of ${j.products.length})`);
    if (j.way === 'tables' && same(j.tables.map((x) => x.code), all[0].tables.map((x) => x[0]))) out.push('tables');
    if (!j.api) out.push('staff (sample people and PINs, gone when a server is connected)');
    return out;
}

/* ---------- build ---------- */
// Tables without a place are put in rows.
function placed(j) {
    return j.areas.flatMap((_, a) => { const list = j.tables.filter((x) => x.area === a), free = list.filter((x) => x.x === undefined || x.y === undefined), cols = Math.max(1, Math.ceil(Math.sqrt(free.length * 1.4))), rows = Math.ceil(free.length / cols); return list.map((x) => { const i = free.indexOf(x); return i < 0 ? x : { ...x, x: Math.round(((i % cols) + 0.5) / cols * 100), y: Math.round((Math.floor(i / cols) + 0.5) / rows * 84) }; }); });
}
export function config(j) {
    const live = !!j.api, tables = j.way === 'tables', pic = (p) => p.draw ?? ['bag', '#8b98a8'];
    const POS = { api: j.api ?? '', langs: j.langs, logo: j.logo ? `img/${basename(j.logo)}` : '', qr: j.qr ? `img/${basename(j.qr)}` : '', sign: j.sign, ...(j.cashNotes && { notes: j.cashNotes }), maxOff: j.maxDiscount, stockBlocks: j.stockBlocks !== false, choices: { ...j.choices, tone: j.choices.tone.startsWith('#') ? 'own' : j.choices.tone }, receipt: j.receipt };
    const G = Object.fromEntries(Object.entries(j.options ?? {}).map(([k, g]) => [k, { name: g.name, ...(g.one && { one: 1, first: g.usual ?? 0 }), ...(g.quiet && { quiet: 1 }), ...(g.label && { label: 1 }), list: g.list.map(([en, km, more]) => [[en, km], cents(more)]) }]));
    const shop = { trade: j.name, name: j.name, icon: j.icon, way: j.way, tax: j.tax, notes: j.quickNotes ?? [], kitchen: !!j.kitchen, item: ['', ''], poster: [j.poster.title, j.poster.text, ['bag', '#8b98a8'], j.poster.photo ? `img/${basename(j.poster.photo)}` : ''], cats: j.categories.map(([en, km, icon, colour]) => [icon, en, km, colour]), areas: tables ? j.areas : [], tables: tables ? placed(j).map((x) => [x.code, x.area, x.seats, x.x, x.y, x.round ? 'r' : '']) : [] };
    const items = j.products.map((p) => ({ id: p.id, cat: p.category, name: p.name, price: cents(p.price), pic: pic(p), photo: p.photo ? `img/${basename(p.photo)}` : '', opts: p.options ?? [], code: p.code ?? '', ...(p.set && { set: p.set }), ...(p.was && { was: cents(p.was) }), ...(p.byWeight && { kg: 1 }), ...(p.key && { quick: 1 }), ...(p.stock !== undefined && { stock: p.stock }), ...(p.soldOut && { out: true }), ...(p.hide && { hide: true }) }));
    const folk = live ? {} : Object.fromEntries(j.staff.map((p, i) => [`s${i + 1}`, p])), say = (n, v) => `const ${n} = ${JSON.stringify(v)};`;
    return `// Written from pos.json by make-pos.mjs. Change that file and build again; changes here are lost.
${say('POS', POS)}
const RATE = ${j.rate}; // riel for one dollar
${say('G', G)}
const FOLK = ${JSON.stringify(folk)};
const TRADES = { shop: { ...${JSON.stringify(shop)},
  items: [
${items.map((x) => `    ${JSON.stringify(x)}`).join(',\n')}
  ] } };
// EAN-13: numbers that start with 20 are kept for codes a shop makes itself.
${read('js/samples.js').match(/^const ean = .*$/m)[0]}
TRADES.shop.items.forEach((it) => { it.code ||= ean(1000 + it.id); });
`;
}
const CUSTOM = `// Your own screens and buttons. This file is loaded last and the build never touches it.
// references/edit.md of the skill explains every helper.
`;
const hash = (v) => createHash('sha256').update(v).digest('hex').slice(0, 16), TONES = { clay: '#c2410c', leaf: '#2c6e3f', ocean: '#1a5fb4', teal: '#0b6e6e', plum: '#86307a', graphite: '#2f343c' };
export function build(folder, change = {}, out = join(folder, 'dist')) {
    const j = { ...JSON.parse(readFileSync(join(folder, 'pos.json'), 'utf8')), ...change }, bad = problems(j, folder);
    if (bad.length) stop(`pos.json needs work:\n  - ${bad.join('\n  - ')}`);
    const list = join(folder, '.built.json'), old = existsSync(list) ? JSON.parse(readFileSync(list, 'utf8')) : {}, made = {}, kept = [], notes = [];
    const put = (file, text, mine = true) => {
        const to = join(out, file); mkdirSync(dirname(to), { recursive: true });
        // Somebody changed this file by hand: it stays as it is.
        if (mine && existsSync(to) && old[file] && hash(readFileSync(to)) !== old[file]) { kept.push(file); made[file] = old[file]; return readFileSync(to, 'utf8'); }
        writeFileSync(to, text); made[file] = hash(text); return text;
    };
    const own = j.choices.tone.startsWith('#') && brandCss(j.choices.tone); if (own) notes.push(...own.notes);
    const f = fonts({ name: j.choices.font, langs: j.langs, url: (x) => `../fonts/${x}` }), sheets = ['fonts', ...CSS, ...(own ? ['brand'] : []), 'custom'], codes = ['icons', 'config', ...JS, 'custom'], stamp = {};
    stamp['css/fonts.css'] = put('css/fonts.css', f.css + '\n', false);
    for (const c of CSS) stamp[`css/${c}.css`] = put(`css/${c}.css`, read(`css/${c}.css`));
    if (own) stamp['css/brand.css'] = put('css/brand.css', own.css, false);
    stamp['js/config.js'] = put('js/config.js', config(j), false);
    for (const c of ['icons', ...JS]) stamp[`js/${c}.js`] = put(`js/${c}.js`, read(`js/${c}.js`));
    for (const [file, text] of [['js/custom.js', CUSTOM], ['css/custom.css', '/* Your own styles. This file is loaded last and the build never touches it. */\n']]) { const to = join(out, file); if (!existsSync(to)) { const from = join(folder, 'dist', file); writeFileSync(to, out !== join(folder, 'dist') && existsSync(from) ? readFileSync(from) : text); } stamp[file] = readFileSync(to, 'utf8'); }
    for (const x of f.files) { mkdirSync(join(out, 'fonts', dirname(x)), { recursive: true }); cpSync(join(APP, 'fonts', x), join(out, 'fonts', x)); cpSync(join(APP, 'fonts', dirname(x), 'LICENSE.txt'), join(out, 'fonts', dirname(x), 'LICENSE.txt')); }
    cpSync(join(APP, 'LICENSE-ICONS.txt'), join(out, 'LICENSE-ICONS.txt'));
    const pictures = [...new Set([j.logo, j.qr, j.poster.photo, ...j.products.map((p) => p.photo)].filter(Boolean))], seen = new Map(), heavy = [];
    mkdirSync(join(out, 'img'), { recursive: true });
    for (const p of pictures) { const b = basename(p); if (seen.has(b) && seen.get(b) !== p) stop(`Two pictures have the same file name: ${seen.get(b)} and ${p}`); seen.set(b, p); cpSync(join(folder, p), join(out, 'img', b)); if (statSync(join(folder, p)).size > 300000) heavy.push(p); }
    if (heavy.length) notes.push(`These pictures are larger than 300 KB and make the till slow: ${one(heavy)}. 800 x 640 is enough.`);
    if (j.api && !j.qr) notes.push('qr is empty: for QR payments the cashier shows the bank\'s own code. A picture of it can go in "qr".');
    const v = (file) => `${file}?v=${hash(stamp[file]).slice(0, 8)}`, title = j.name[j.langs[0] === 'km' ? 1 : 0], safe = title.replace(/[<&"]/g, (c) => ({ '<': '&lt;', '&': '&amp;', '"': '&quot;' })[c]), colour = own ? own.brand : TONES[j.choices.tone];
    const icon = j.logo ? `img/${basename(j.logo)}` : 'icon.svg';
    if (!j.logo) put('icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${colour}"/><g transform="translate(116 116) scale(11.667)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${new Function(`${read('js/icons.js')}; return ICONS;`)()[j.icon]}</g></svg>\n`, false);
    put('app.webmanifest', JSON.stringify({ name: title, short_name: title.slice(0, 24), start_url: './', display: 'fullscreen', background_color: '#ffffff', theme_color: colour, icons: [{ src: icon, sizes: 'any', ...(icon.endsWith('.svg') && { type: 'image/svg+xml' }) }] }) + '\n', false);
    put('index.html', `<!doctype html>
<html lang="${j.langs[0]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="${colour}">
<title>${safe}</title>
<link rel="icon" href="${icon}">
<link rel="manifest" href="app.webmanifest">
${sheets.map((s) => `<link rel="stylesheet" href="${v(`css/${s}.css`)}">`).join('\n')}
</head>
<body>
<noscript>${j.langs.includes('km') ? 'សូមបើក JavaScript។ ' : ''}Please switch on JavaScript.</noscript>
${codes.map((s) => `<script src="${v(`js/${s}.js`)}"></script>`).join('\n')}
</body>
</html>
`, false);
    if (out === join(folder, 'dist')) writeFileSync(list, JSON.stringify(made, null, 1));
    return { j, out, kept, notes, sample: stillSample(j) };
}

/* ---------- the small PHP server ---------- */
// Only dist/ is meant to be public. The server's own files stay beside it, out of reach of a browser.
export function php(folder) {
    const file = join(folder, 'pos.json'), text = readFileSync(file, 'utf8'), from = join(SKILL, 'assets', 'connect', 'php'), to = join(folder, 'server'), left = [];
    if (!/"api": ""/.test(text)) stop('"api" in pos.json is already filled in. Empty it first if you want the PHP server of this skill.');
    mkdirSync(to, { recursive: true }); mkdirSync(join(folder, 'dist'), { recursive: true });
    const put = (path, make) => (existsSync(path) ? left.push(path) : make());
    for (const f of ['api.php', 'setup.php', 'schema.sql', 'config.sample.php']) put(join(to, f), () => cpSync(join(from, f), join(to, f)));
    put(join(folder, 'dist', 'api.php'), () => writeFileSync(join(folder, 'dist', 'api.php'), "<?php\nrequire __DIR__ . '/../server/api.php';\n"));
    put(join(folder, '.gitignore'), () => writeFileSync(join(folder, '.gitignore'), 'server/config.php\n'));
    writeFileSync(file, text.replace('"api": ""', '"api": "api.php"'));
    return left;
}
// Writes pos.json and copies the sample photos it names.
export function start(folder, o) {
    const j = create(o); mkdirSync(join(folder, 'img'), { recursive: true });
    for (const p of new Set([j.poster.photo, ...j.products.map((x) => x.photo)].filter(Boolean))) cpSync(join(APP, 'photos', basename(p)), join(folder, p));
    writeFileSync(join(folder, 'pos.json'), written(j)); return j;
}

/* ---------- the command line ---------- */
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) try {
    const [what, where, ...rest] = process.argv.slice(2), o = {};
    for (let i = 0; i < rest.length; i += 2) { const k = rest[i].replace(/^--/, ''); if (!['choices', 'set', 'trade', 'name', 'langs'].includes(k) || rest[i + 1] === undefined) stop(`Unknown or empty option: ${rest[i]}`); o[k] = k === 'langs' ? rest[i + 1].split(',').map((x) => x.trim()).filter(Boolean) : k === 'set' ? +rest[i + 1] : rest[i + 1]; }
    if (!['new', 'build', 'php'].includes(what) || !where) stop('Use:  new <folder> [--choices "…"] [--set 1-6] [--trade restaurant|cafe|mart|clothes] [--name "…"] [--langs en,km]\n      build <folder>\n      php <folder>');
    const folder = resolve(where);
    if (what === 'new') { if (existsSync(join(folder, 'pos.json'))) stop(`${folder} already has a pos.json. Change that file and run build.`); start(folder, o); }
    if (what === 'php') { const left = php(folder); if (left.length) console.log(`Was there already, so left alone: ${one(left)}`); console.log(`Next: copy ${join(folder, 'server', 'config.sample.php')} to config.php and fill it in, then in ${folder} run\n  php server/setup.php start "<name of the manager>"`); }
    const r = build(folder);
    console.log(`Built ${join(r.out, 'index.html')}`);
    console.log(r.j.api ? `Connected to: ${r.j.api}` : 'Not connected: sample people, nothing is saved. Connect a server before the first real sale (references/connect.md).');
    r.notes.forEach((x) => console.log(`Note: ${x}`));
    if (r.kept.length) console.log(`Changed by hand, so left alone: ${one(r.kept)}`);
    console.log(r.sample.length ? `Still sample: ${one(r.sample)}` : 'Nothing is left from the sample.');
} catch (e) { if (!e.told) throw e; console.error(e.message); process.exit(1); }
