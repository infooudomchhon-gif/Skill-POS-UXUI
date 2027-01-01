// Tests the till of this skill itself: how it behaves, how it builds, how it reads and how it fits. Run it after a change in assets/app.
//   node test.mjs                          everything, a few parts side by side (about a minute)
//   node test.mjs tables | shops | build | fly | look <warm|…> | size <390x844> …      only that part
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { open, sleep } from './lib/browser.mjs';
import { choices, samples } from './lib/app.mjs';
import { till, VIEWS } from './lib/views.mjs';
import { brandCss, build, config, contrast, create, php, problems, readChoices, start, stillSample, written } from './make-pos.mjs';

const [part, ...rest] = process.argv.slice(2), LOOKS = Object.keys(choices().T.look[1]), SIZES = ['360x740', '390x844', '740x360', '844x390', '768x1024', '1024x768', '1280x800', '1366x768', '1600x900'];
let ok = 0; const bad = [];
const is = (name, got, want = true) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a === b) ok++; else bad.push(`${name}: got ${a?.slice(0, 300)}, wanted ${b}`); };
const P=`const tap=(a,g)=>{const e=[...document.querySelectorAll('[data-act="'+a+'"]')].find(x=>g===undefined||x.dataset.arg===String(g)); if(!e) throw new Error('no button '+a+' '+g); if(e.disabled) throw new Error('disabled '+a+' '+g); e.dispatchEvent(new MouseEvent('click',{bubbles:true}));}; const type=(s)=>{for(const k of s) document.dispatchEvent(new KeyboardEvent('keydown',{key:k==='\\n'?'Enter':k,bubbles:true}));}; const wait=(n)=>new Promise(r=>setTimeout(r,n));`;
/* ---------- how it behaves ---------- */
async function use(list) { const b = await till(), t = async (name, code, want = true) => { let r; try { r = await b.run(code); } catch (e) { r = `ERROR ${e.message.slice(0, 200)}`; } is(name, r, want); }; await list(t); await sleep(200); is('no script errors', b.errors, []); is('nothing is asked from another site', b.asked.filter((u) => /^https?:/.test(u)), []); await b.close(); }
const tables = async (t) => {
    await t('probe finds a fault',`put({},'sell');document.querySelector('.total dt').style.color='#ddd';return probeContrast().length>0`);
    await t('table order',P+`put({},'tables');tap('table','5');tap('guests',3);tap('start','5');const o=cur();tap('add',15);tap('add',15);return [A.route,o.table,o.guests,o.lines.length,o.lines[0].qty,document.querySelector('[data-act=pay]').disabled]`,['sell','5',3,1,2,true]);
    await t('options and price',P+`tap('add',1);tap('opt','dish:1');tap('opt','extra:0');tap('jot','No chili');tap('many','n:1');tap('put');const l=cur().lines[1];return [l.price,l.qty,l.note,words(l)]`,[550,2,'No chili',['Large','Fried egg']]);
    await t('sent to the kitchen',P+`const n=D.tickets.length;tap('send');return [D.tickets.length-n,unsent(cur()).length,stateOf(T().tables[4]),nameOf(D.tickets.at(-1))]`,[1,0,'cooking','Table 5']);
    await t('sent dish needs a manager',P+`tap('edit',cur().lines[0].k);tap('why',1);tap('cancelsent');const k=SH.name;for(const d of '1111'){tap('agree',d)}await wait(250);const still=cur().lines.length;for(const d of '4444'){tap('agree',d)}await wait(250);return [k,still,cur().lines.length,D.tickets.at(-1).lines.length]`,['manager',2,1,1]);
    await t('move, then join',P+`tap('move');tap('moveto','4');const a=cur().table;tap('move');tap('moveto','3');return [a,cur().table,cur().lines.length,nameOf(D.tickets.at(-1)),orderAt('4')===undefined]`,['4','3',4,'Table 3',true]);
    await t('pay cash in dollars',P+`put({},'pay');const o=cur(),d=dueOf(o),box={...D.box};tap('fast','usd:2000');const g=giveBack(changeOf(d));tap('paid','cash');return [d,g,A.route,D.box.usd-box.usd,D.box.khr-box.khr,D.orders.includes(o),stateOf(T().tables[2])]`,[1550,{usd:400,khr:2100},'done',1600,-2100,false,'free']);
    await t('keypad: both currencies',P+`put({},'pay');for(const k of '10')tap('digit',k);tap('field','khr');for(const k of '30000')tap('digit',k);const c=changeOf(nowDue(cur()));tap('give','khr');const x=giveBack(c);tap('give','usd');return [c.ok,x,giveBack(c)]`,[true,{usd:0,khr:7500},{usd:182,khr:0}]);
    await t('riel only, exact',P+`put({},'pay');const r=toRiel(1550);tap('fast','khr:'+r);const c=changeOf(1550);tap('paid','cash');const p=D.bills[0].pays[0];return [r,c.ok,giveBack(c),p.back]`,[63600,true,{usd:0,khr:0},{usd:0,khr:0}]);
    await t('too little is refused',P+`put({},'pay');tap('digit','5');settle('cash');return [A.route,document.querySelector('.pay-do .primary').disabled,document.querySelector('.change').className]`,['pay',true,'change short']);
    await t('every amount: change is right',`put({},'pay');let worst=0;for(let due=5;due<6000;due+=7)for(const got of [2000,5000,10000])if(got>=due){const c=changeOf(due,{c:got,r:0});for(const h of ['mix','khr']){const x=giveBack(c,h),v=x.usd+x.khr*100/RATE;worst=Math.max(worst,Math.abs(v-(got-due)));if(x.usd%100||x.khr%100||x.khr>=(h==='mix'?RATE:1e9))return 'odd '+due+' '+got+JSON.stringify(x);}}return worst<=1.23`);
    await t('split in three',P+`put({},'pay');const o=cur();tap('share');tap('parts',3);tap('shut');const l=[];for(let i=0;i<3;i++){l.push(nowDue(o));tap('fast','usd:'+nowDue(o));tap('paid','cash');}return [l,l.reduce((a,x)=>a+x),A.route,D.bills[0].pays.length]`,[[517,517,516],1550,'done',3]);
    await t('split by lines with a discount',P+`put({},'pay');const o=cur();tap('discount');tap('off','pct:10');tap('share');tap('pickline',o.lines[0].k);tap('shut');const a=nowDue(o);tap('how','qr');tap('paid','qr');const b=nowDue(o);tap('how','card');tap('paid','card');return [dueOf(o),a,b,a+b,D.bills[0].pays.map(p=>p.how)]`,[1395,990,405,1395,['qr','card']]);
    await t('large discount needs a manager',P+`put({},'pay');tap('discount');tap('off','pct:20');const s=SH.name,none=cur().off;for(const d of '4444')tap('agree',d);await wait(250);return [s,none,cur().off,dueOf(cur())]`,['manager',null,{pct:20},1240]);
    await t('manager needs no PIN',P+`put({role:'manager'},'pay');tap('discount');tap('off','pct:50');return cur().off`,{pct:50});
    await t('one press',P+`put({pay:3},'pay');tap('oncash','usd:5000');return [A.route,D.bills[0].pays[0].back]`,['done',{usd:3400,khr:2100}]);
    await t('step by step',P+`put({pay:2},'pay');tap('how','cash');tap('fast','usd:1550');tap('paid','cash');return A.route`,'done');
    await t('waiter cannot take money',P+`put({role:'waiter'},'sell');const n=document.querySelectorAll('[data-act=pay]').length,a=may('pay');tap('ask');return [n,a,stateOf(T().tables[2]),A.route]`,[0,false,'bill','tables']);
    await t('reserve and undo',P+`put({},'tables');tap('table','5');tap('booking','5');tap('book','5');const s=stateOf(T().tables[4]);document.querySelector('.toast button').click();return [s,stateOf(T().tables[4])]`,['held','free']);
};
const shops = async (t) => {
    await t('wrong and right PIN',P+`put({},'login');tap('face','dara');type('1111');await wait(250);const x=[A.route,A.bad];type('2222');await wait(250);return [...x,A.route,S.role]`,['login',true,'tables','waiter']);
    await t('PIN only',P+`put({sign:2,trade:'cafe'},'login');type('4444');await wait(250);return [A.route,S.role]`,['sell','manager']);
    await t('café: pay makes a ticket and a number',P+`put({trade:'cafe'},'sell');tap('add',14);const o=cur();tap('to','away');tap('pay');tap('fast','usd:1000');tap('paid','cash');const x=D.tickets.at(-1);return [dueOf(o),x.order===o.id,x.to,nameOf(x).endsWith(String(o.no)),cur()]`,[400,true,'away',true,null]);
    await t('hold and take back',P+`put({trade:'cafe'},'sell');const o=cur();tap('hold');const h=D.orders.filter(x=>x.held).length,e=cur();tap('held');tap('resume',o.id);return [h,e,cur()===o,D.orders.filter(x=>x.held).length]`,[3,null,true,2]);
    await t('kitchen, step by step',P+`put({role:'manager'},'kitchen');const x=D.tickets.find(y=>y.st==='new');tap('cooked',x.id+':'+x.lines[0].k);tap('bump',x.id);tap('bump',x.id);const s=x.st;const st=stateOf(T().tables.find(q=>q[0]==='G2'));tap('bump',x.id);return [x.done.length,s,st,x.st,stateOf(T().tables.find(q=>q[0]==='G2'))]`,[1,'ready','ready','gone','seated']);
    await t('scanner types fast',P+`put({trade:'mart'},'sell');D.draft=null;const it=T().items[7];type(it.code+'\\n');return [cur().lines[0].id,cur().lines[0].qty]`,[8,1]);
    await t('stock ends',P+`const it=T().items[7];for(let i=0;i<4;i++)scan(it.code);return cur().lines[0].qty`,3);
    await t('3 * code',P+`scan('3*'+T().items[0].code);return cur().lines.at(-1).qty`,3);
    await t('unknown barcode is sold and remembered',P+`scan('8850000000017');const s=SH.name;document.querySelector('[data-in=uname]').value='Candle <b>';document.querySelector('[data-in=uprice]').value='1.25';tap('newitem');const l=cur().lines.at(-1);shut();scan('8850000000017');return [s,l.price,l.qty,document.querySelector('.lines').innerHTML.includes('<b>&lt;')||!document.querySelector('.lines b b')]`,['unknown',125,2,true]);
    await t('weighed',P+`tap('add',18);for(const k of '1250')tap('gram',k);tap('weighed');const l=cur().lines.at(-1);return [l.kg,lineSum(l)]`,[1.25,150]);
    await t('stock after paying',P+`const n=stockOf(item(8));tap('pay');tap('how','card');tap('paid','card');return [n,stockOf(item(8))]`,[3,0]);
    await t('remove and undo',P+`put({trade:'mart'},'sell');const n=cur().lines.length;tap('qty',cur().lines[1].k+':-1');const m=cur().lines.length;document.querySelector('.toast button').click();return [n-m,cur().lines.length===n,cur().lines[1].qty]`,[1,true,1]);
    await t('clothes: size and code',P+`put({trade:'clothes'},'sell');scan(T().items[10].code);const s=SH.name;tap('opt','foot:4');tap('put');return [s,words(cur().lines.at(-1))]`,['choose',['41']]);
    await t('close the shift',P+`put({},'close');const w=D.box;tap('count','u20:1');const f=document.querySelector('.expect .bad')?.textContent;A.count={u50:1,u20:1,u10:1,u5:1,u1:3,k50000:1,k20000:2,k5000:1,k500:1};render();const e=[...document.querySelectorAll('.expect em')].map(x=>x.textContent);tap('closeshift');type('');return [w,!!f,e[0],A.route,D.closed]`,[{usd:8800,khr:95800},true,'Exact','login',true]);
    await t('open the next one',P+`tap('face','sokha');type('1111');await wait(250);const r=A.route;tap('aslast');tap('openshift');return [r,D.box,D.took,A.route]`,['count',{usd:8800,khr:95500},{cash:0,qr:0,card:0},'tables']);
    await t('refund needs a manager',P+`put({},'bills');const x=D.bills[0],t0=D.took.cash;tap('refund',x.no);for(const d of '4444')tap('agree',d);await wait(250);return [x.refund,t0-D.took.cash]`,[true,1450]);
    await t('without internet',P+`put({trade:'cafe'},'settings');tap('flip','offline');go('sell');tap('pay');tap('how','qr');tap('paid','qr');const w=D.waiting;go('settings');tap('flip','offline');return [w,D.waiting]`,[1,0]);
    await t('customer packet has no names or PINs',P+`put({trade:'cafe'},'sell');const s=JSON.stringify(packet());return [packet().st,/Sokha|1111|cashier/.test(s)]`,['order',false]);
    await t('table order stays private until paying',P+`put({},'sell');const a=packet().st;tap('pay');return [a,packet().st]`,['idle','pay']);
    await t('search finds Khmer and English',P+`put({lang:'km'},'sell');A.q='អាម៉ុក';const a=found().length;A.q='amok';return [a,found().length]`,[1,1]);
    await t('barcodes are valid EAN-13',`return Object.values(TRADES).every(T=>T.items.every(i=>[...i.code].reduce((a,c,k)=>a+ +c*(k%2?3:1),0)%10===0&&/^\\d{13}$/.test(i.code)))&&new Set(Object.values(TRADES).flatMap(T=>T.items.map(i=>i.code))).size===Object.values(TRADES).reduce((a,T)=>a+T.items.length,0)`);
    await t('every text has Khmer',`const out=[];for(const T of Object.values(TRADES))for(const i of T.items)if(!/[\\u1780-\\u17ff]/.test(i.name[1]))out.push(i.name[0]);return out`,[]);
};

/* ---------- how it builds ---------- */
async function builds() {
    const dir = mkdtempSync(join(tmpdir(), 'pos-build-')), { T, PARTS, SETS, WORDS } = choices(), said = (f) => { try { f(); return ''; } catch (e) { return e.message; } };
    try {
        is('the text of the preview is understood', readChoices('POS. How we sell: Café · Look: Soft · Colour: Teal · Dark · Order on the left · Sign in: 2 (PIN only) · Menu: 3 (List)'), { trade: 'cafe', look: 'soft', tone: 'teal', mode: 'dark', hand: 'left', sign: 2, nav: 3 });
        for (const k of ['trade', 'look', 'tone', 'font', 'photos', 'motion', 'fly', 'touch']) for (const [v, w] of Object.entries(T[k][1])) { const name = { trade: 'How we sell', look: 'Look', tone: 'Colour', font: 'Font', photos: 'Pictures', motion: 'Animation', fly: 'Flies to the order', touch: 'Buttons' }[k]; is(`choice ${name}: ${w[0]}`, readChoices(`${name}: ${w[0]}`), { [k]: v }); }
        for (const [k, [n, en]] of Object.entries(PARTS)) is(`choice ${en}`, readChoices(`${en}: ${n}`), { [k]: n });
        is('an unknown choice is told', said(() => readChoices('Look: Shiny')).includes('Shiny'));
        { const old = create({ set: 1 }); old.choices.fly = undefined; is('a till from before the dot still builds', problems(old), []); old.choices.fly = 'bird'; is('an unknown flight is refused', problems(old).length, 1); }
        SETS.forEach((_, i) => is(`set ${i + 1} is sound`, problems(create({ set: i + 1 })), []));
        for (const trade of Object.keys(samples().TRADES)) { const j = create({ trade }); is(`${trade}: sound`, problems(j), []); is(`${trade}: written and read again`, JSON.parse(written(j)), j); is(`${trade}: says what is sample`, stillSample(j).length >= 5); }
        const j = create({ trade: 'restaurant' }), with_ = (f) => { const x = structuredClone(j); f(x); return problems(x); };
        for (const [name, f, word] of [
            ['a price with three decimals', (x) => { x.products[0].price = 1.005; }, 'price'], ['an unknown category', (x) => { x.products[0].category = 99; }, 'category'], ['two products with one id', (x) => { x.products[1].id = x.products[0].id; }, 'twice'], ['two with one barcode', (x) => { x.products[0].code = x.products[1].code = '12345678'; }, 'twice'],
            ['an unknown option group', (x) => { x.products[0].options = ['none']; }, 'option group'], ['a PIN used twice', (x) => { x.staff[0].pin = x.staff[1].pin; }, 'PIN'], ['a table used twice', (x) => { x.tables[1].code = x.tables[0].code; }, 'twice'], ['a picture outside the folder', (x) => { x.logo = '../secret.png'; }, 'logo'], ['HTML in a name', (x) => { x.products[0].name[0] = '<b>x</b>'; }, '<'], ['a text without Khmer', (x) => { x.products[0].name = ['Soup']; }, 'name'], ['riel beside another money', (x) => { x.sign = '€'; }, 'riel'], ['an own colour that is none', (x) => { x.choices.tone = '#12'; }, 'tone'],
        ]) { const list = with_(f); is(`refused: ${name}`, list.length > 0 && list.some((x) => x.includes(word))); }
        for (const c of ['#1a5fb4', '#ffd400', '#ff6b35', '#00a86b', '#111111', '#f5f5f5', '#e11d48', '#7c3aed', '#8fd3ff']) { const css = brandCss(c).css, h = (v, n) => [...css.matchAll(new RegExp(`--${v}: (#[0-9a-f]{6})`, 'g'))].map((m) => [1, 3, 5].map((i) => parseInt(m[1].slice(i, i + 2), 16)))[n]; is(`own colour ${c} is readable`, [contrast(h('brand', 0), h('on', 0)) >= 4.5, contrast(h('ink', 0), h('soft', 0)) >= 4.5, contrast(h('brand', 1), h('on', 0)) >= 4.5], [true, true, true]); }
        // a project: built, changed by hand, built again
        const a = join(dir, 'a'), file = join(a, 'dist', 'js', 'sell.js'), own = join(a, 'dist', 'js', 'custom.js'); start(a, { trade: 'cafe', name: 'Test Café', langs: ['en'] }); let r = build(a); is('builds', [existsSync(join(a, 'dist', 'index.html')), r.kept, r.sample.includes('name')], [true, [], false]);
        writeFileSync(file, readFileSync(file, 'utf8') + '\n// mine\n'); writeFileSync(own, '// own\n'); r = build(a); is('a file changed by hand stays', [r.kept, readFileSync(file, 'utf8').endsWith('// mine\n'), readFileSync(own, 'utf8')], [['js/sell.js'], true, '// own\n']);
        is('only the folder dist/ holds no source or PIN of a server', existsSync(join(a, 'dist', 'pos.json')), false);
        php(a); r = build(a); is('with the server: no sample people in the page', [/\b(1111|2222|3333|4444)\b/.test(readFileSync(join(a, 'dist', 'js', 'config.js'), 'utf8').split('items:')[0]), r.j.api], [false, 'api.php']); is('the server files stay outside dist', [existsSync(join(a, 'server', 'api.php')), existsSync(join(a, 'dist', 'setup.php'))], [true, false]);
        // one language, one currency, no photos, tables without a place
        const c = join(dir, 'c'); start(c, { trade: 'restaurant', langs: ['km'] }); const q = JSON.parse(readFileSync(join(c, 'pos.json'), 'utf8')); q.rate = 0; q.sign = '฿'; q.cashNotes = [1000, 500, 100, 50, 20, 10, 5, 2, 1]; q.choices.tone = '#ffd400'; q.products.forEach((p) => { delete p.photo; }); q.tables.forEach((x) => { delete x.x; delete x.y; }); writeFileSync(join(c, 'pos.json'), written(q)); build(c); writeFileSync(join(c, 'dist', 'js', 'custom.js'), "addPage({ route: 'loyal', name: ['Regulars', 'ភ្ញៀវប្រចាំ'], icon: 'star', roles: 'manager', draw: () => `<section class=\"page\"><h1>${esc('<Mine>')}</h1></section>` });\n"); build(c);
        is('tables get a place', new Function(`${config(q)}; return TRADES.shop.tables.every((x) => x[3] >= 0 && x[3] <= 100 && x[4] >= 0 && x[4] <= 100) && new Set(TRADES.shop.tables.map((x) => x[1] + ':' + x[3] + ':' + x[4])).size === TRADES.shop.tables.length`)());
        const b = await open(pathToFileURL(join(c, 'dist', 'index.html')).href, 1280, 800), P2 = P + `const pins=Object.values(FOLK),boss=pins.find(x=>x.role==='manager');`;
        is('Khmer only, baht only, from the PIN to the receipt', await b.run(P2 + `if(S.sign!==2)tap('face',boss.id);type(boss.pin);await wait(300);tap('count','u1000:1');tap('openshift');openSheet('seat',{code:T().tables[0][0],n:2});tap('start',T().tables[0][0]);const it=T().items.find(i=>!i.opts.length&&!i.out);tap('add',it.id);tap('send');tap('pay');const d=dueOf(cur());ACTS.how2('cash');ACTS.fast('usd:'+(d+1000));const r=giveBack(changeOf(d));await settle('cash');return [document.documentElement.lang,r,A.route,/៛/.test(document.body.innerText),/NaN|undefined/.test(document.body.innerText),document.querySelectorAll('[data-act=lang]').length]`).catch((e) => e.message.slice(0, 300)), ['km', { usd: 1000, khr: 0 }, 'done', false, false, 0]);
        is('a page of your own', await b.run(P2 + `tap('go','loyal');const h=document.querySelector('#page h1').textContent;S.role='cashier';return [h,may('loyal')]`), ['<Mine>', false]);
        is('built till: no errors, nothing from elsewhere', [b.errors, b.asked.filter((u) => /^https?:/.test(u))], [[], []]); await b.close();
    } finally { try { rmSync(dir, { recursive: true, force: true }); } catch {} } // the folder made above
}

/* ---------- the picture or the dot that flies into the order, frame by frame ---------- */
async function flies() {
    const b = await till();
    for (const [st, size] of [[{ trade: 'mart', cart: 3 }, [1280, 800]], [{ trade: 'mart', cart: 1 }, [1280, 800]], [{ trade: 'cafe', cart: 1 }, [1280, 800]], [{ trade: 'mart', cart: 1, hand: 'left' }, [1280, 800]], [{ trade: 'mart', cart: 1 }, [390, 844, true]]].flatMap(([st, size]) => ['picture', 'dot'].map((fly) => [{ ...st, fly }, size])).concat([[{ trade: 'cafe', cart: 2, menu: 2, fly: 'dot' }, [1280, 800]]])) {
        await b.size(...size);
        const r = await b.run(`put({...${JSON.stringify(st)},motion:'lively'},'sell');await new Promise(r=>setTimeout(r,900));
            const e=[...document.querySelectorAll('.item')].find(x=>{const it=item(+x.dataset.arg);return !it.opts?.length&&!it.kg&&!it.out});const p=(e.querySelector('.pic')??e).getBoundingClientRect(),from=[p.x+p.width/2,p.y+p.height/2];e.click();
            const shown=document.querySelector('.fly i'),seen=!shown?'nothing':shown.querySelector('.pic')?'picture':shown.offsetWidth<=24&&!shown.childNodes.length?'dot':'other';
            const mid=(x)=>{const q=x.getBoundingClientRect();return [q.x+q.width/2,q.y+q.height/2]},way=[],t0=performance.now();while(document.querySelector('.fly')&&performance.now()-t0<1500){way.push(mid(document.querySelector('.fly i')));await new Promise(requestAnimationFrame)}
            const g=landing().getBoundingClientRect();return {from,way,seen,goal:[g.x,g.y,g.right,g.bottom],landed:!!document.querySelector('.landed')}`);
        const a = r.way[0] ?? [-999, 0], z = r.way.at(-1) ?? [-999, 0]; is(`flies from the product to the line: ${JSON.stringify(st)} ${size[0]}`, [Math.hypot(a[0] - r.from[0], a[1] - r.from[1]) < 45, z[0] >= r.goal[0] - 25 && z[0] <= r.goal[2] + 25 && z[1] >= r.goal[1] - 45 && z[1] <= r.goal[3] + 45, r.landed, r.seen], [true, true, true, st.fly]);
    }
    await b.close();
}

/* ---------- how it reads and how it fits ---------- */
const sums = (found, n) => { for (const [k, v] of found) bad.push(`${v[0]}${v.length > 1 ? `   and ${v.length - 1} more` : ''}`); ok += n - found.size; };
async function looks(look) {
    const b = await till(), tones = Object.keys(choices().T.tone[1]), found = new Map(); let i = 0, n = 0;
    for (const [st, r, c] of VIEWS) for (const mode of ['light', 'dark']) { const tone = tones[i++ % tones.length], v = JSON.stringify({ ...st, look, mode, tone, font: ['clear', 'friendly', 'paper'][i % 3], lang: i % 4 ? 'en' : 'km' }); let out; try { out = await b.run(`put(${v},${JSON.stringify(r)},${JSON.stringify(c ?? '')});return probeContrast()`); } catch (e) { out = [`stops: ${e.message.slice(0, 160)}`]; } n++; for (const x of out) { const k = x.replace(/ [\d.]+$/, ''); found.set(k, [...(found.get(k) ?? []), `hard to read: ${x} · ${look} ${mode} ${tone} ${r} ${JSON.stringify(st)} ${c ?? ''}`]); } }
    sums(found, n); is('no script errors', b.errors.slice(0, 3), []); await b.close();
}
async function sizes(s) {
    const [w, h] = s.split('x').map(Number), b = await till(w, h, w < 1000), found = new Map(); let n = 0;
    for (const lang of ['en', 'km']) for (const [st, r, c] of VIEWS) { const v = JSON.stringify({ ...st, lang, font: n % 2 ? 'clear' : 'friendly' }); let out; try { out = await b.run(`put(${v},${JSON.stringify(r)},${JSON.stringify(c ?? '')});return probeLayout()`); out = out.filter((x) => !x.startsWith('cut strong. ')); /* the name of the shop may end with … */ } catch (e) { out = [`stops: ${e.message.slice(0, 160)}`]; } n++; for (const x of out) { const k = x.replace(/-?\d+\.\.\d+|\d+x\d+|"[^"]*"|\d+$/g, ''); found.set(k, [...(found.get(k) ?? []), `${x} · ${s} ${lang} ${r} ${JSON.stringify(st)} ${c ?? ''}`]); } }
    sums(found, n); is('no script errors', b.errors.slice(0, 3), []); await b.close();
}

/* ---------- running ---------- */
if (!part) {
    const jobs = [['tables'], ['shops'], ['build'], ['fly'], ...LOOKS.map((l) => ['look', l]), ...SIZES.map((s) => ['size', s])], side = Math.min(5, Math.max(1, Math.floor(cpus().length / 3))); let failed = 0;
    const one = (job) => new Promise((done) => { const c = spawn(process.execPath, [fileURLToPath(import.meta.url), ...job], { stdio: ['ignore', 'pipe', 'inherit'] }); let text = ''; c.stdout.on('data', (d) => { text += d; }); c.on('exit', (code) => { if (code) failed++; process.stdout.write(text); done(); }); });
    await Promise.all(Array.from({ length: side }, async () => { while (jobs.length) await one(jobs.shift()); }));
    console.log(failed ? `\n${failed} parts have problems.` : '\nEverything passed.'); process.exit(failed ? 1 : 0);
}
const PART = { tables: () => use(tables), shops: () => use(shops), build: builds, fly: flies, look: async () => { for (const l of rest) await looks(l); }, size: async () => { for (const s of rest) await sizes(s); } };
if (!PART[part]) { console.error(`There is no part "${part}". Parts: ${Object.keys(PART).join(', ')}`); process.exit(1); }
await PART[part](); console.log(`${[part, ...rest].join(' ')}: ${ok} passed${bad.length ? `, ${bad.length} FAILED\n  ${bad.join('\n  ')}` : ''}`); process.exit(bad.length ? 1 : 0);
