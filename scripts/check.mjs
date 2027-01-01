// Opens every screen of a finished till, as every role, in every language, light and dark, at nine screen sizes.
//   node check.mjs <folder> [--out shots]
// It works on a copy with an invented day in it, so a connected till is checked too and your server is never touched.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { open } from './lib/browser.mjs';
import { config, create, problems, stillSample } from './make-pos.mjs';

const [where, ...rest] = process.argv.slice(2), here = dirname(fileURLToPath(import.meta.url));
if (!where || !existsSync(join(where, 'dist', 'index.html'))) { console.error('Use:  node check.mjs <folder with pos.json and dist> [--out shots]\nBuild it first with make-pos.mjs.'); process.exit(1); }
const out = rest[0] === '--out' && rest[1] ? resolve(rest[1]) : '', folder = resolve(where), real = JSON.parse(readFileSync(join(folder, 'pos.json'), 'utf8')), found = new Map(), short = new Set(); let views = 0;
// The same thing on another screen or at another width is one problem, told once with the first place.
const tell = (what, at) => { const key = what.replace(/-?[\d.]+|"[^"]*"/g, '#'), x = found.get(key); x ? x.n++ : found.set(key, { what, at, n: 1 }); };

/* ---------- a copy without a server ---------- */
problems(real, folder).forEach((x) => tell(`pos.json: ${x}`, 'build'));
const tmp = mkdtempSync(join(tmpdir(), 'pos-look-')), dist = join(tmp, 'dist'); cpSync(join(folder, 'dist'), dist, { recursive: true });
const j = { ...real, api: '', staff: create({ trade: 'restaurant' }).staff.filter((p) => (real.kitchen || p.role !== 'kitchen') && (real.way === 'tables' || p.role !== 'waiter')) };
writeFileSync(join(dist, 'js/config.js'), config(j));
const url = pathToFileURL(join(dist, 'index.html')).href, probe = readFileSync(join(here, 'lib', 'probe.js'), 'utf8');

/* ---------- an invented day, made with the products that are there ---------- */
const DAY = `window.fillDay=()=>{
  Store.on=false;Store.state='start';D=emptyDay();DAY[S.trade]=D;Object.assign(D,{no:12,billNo:1000,closed:false,box:{usd:6000,khr:TWO?100000:0},opened:new Date(Date.now()-9e6),before:{usd:6000,khr:0,count:{}}});A=freshView();
  const have=T().items.filter(i=>!i.out&&!i.hide),long=[...have].sort((a,b)=>t(b.name).length-t(a.name).length),some=(n,k)=>Array.from({length:k},(_,i)=>{const it=(i%2?long:have)[(n+i)%have.length],l=mk(it.id,it.kg?1:1+(n+i)%3);if(it.kg)l.kg=0.845;return l}),ago=(m)=>new Date(Date.now()-m*6e4);
  for(let i=0;i<5;i++){const how=['cash','qr','card','cash','qr'][i],o={lines:some(i*3,1+i%3),pays:[],off:i===1?{pct:10}:null},total=dueOf(o),paid=how==='cash'?Math.ceil(total/1000)*1000:0,g=paid?giveBack({c:paid-total},'mix'):{usd:0,khr:0};D.took[how]+=total;D.bills.unshift({no:++D.billNo,order:++D.no,table:T().way==='tables'?T().tables[i%T().tables.length][0]:null,to:'here',at:ago(150-i*20),by:{name:Object.values(FOLK)[0].name},lines:o.lines.map(l=>({name:item(l.id).name,id:l.id,qty:l.qty,price:l.price,sum:lineSum(l),pick:l.pick,kg:l.kg})),sub:subOf(o),off:offOf(o),pct:o.off?.pct,total,pays:[{how,cents:total,usd:paid,khr:0,back:g}]})}
  const put=(n,k,more,st)=>{const o=newOrder(more);o.lines=some(n,k);if(st){o.lines.forEach(l=>{l.sent=true});if(T().kitchen)D.tickets.push({id:uid(),order:o.id,table:o.table,no:o.no,to:o.table?'table':o.to,at:more.at,st,done:[],lines:o.lines.map(l=>({k:l.k,id:l.id,qty:l.qty,words:l.pick,note:l.note}))})}return o};
  if(T().way==='tables'){const names=T().tables.map(x=>x[0]);[['new',4],['cook',12],['ready',20],['gone',45]].forEach(([st,m],i)=>{if(names[i])put(i*2,2+i,{table:names[i],guests:2,at:ago(m),asked:st==='gone'},st)});if(names[4])put(0,0,{table:names[4],guests:1,at:ago(1)});if(names[5])D.booked[names[5]]={name:['Family of eight','គ្រួសារ 8 នាក់'],at:'19:30'};window.busy=names[0];window.calm=names[6]??names.at(-1)}
  else{put(1,2,{held:true,at:ago(6)});[['new',2],['cook',6],['ready',9]].forEach(([st,m],i)=>{const o=put(i*2,2,{at:ago(m),to:i?'here':'away'},st);D.orders=D.orders.filter(x=>x!==o)});const o=newOrder();D.draft=o.id;o.lines=some(0,4);window.busy=null}
};
window.PLACES=()=>{const w=T().way,own=()=>w==='tables'?orderAt(busy).id:D.draft,sell=()=>go('sell',{order:own()}),two=have=>T().items.find(have);return Object.entries({
  login:()=>{A.route='login';A.who=S.sign===1?Object.keys(FOLK)[0]:null;render(true)},count:()=>go('count'),
  tables:w==='tables'&&(()=>go('tables')),seat:w==='tables'&&(()=>{go('tables');openSheet('seat',{code:calm,n:2})}),booking:w==='tables'&&(()=>{go('tables');openSheet('booking',{code:calm})}),move:w==='tables'&&(()=>{sell();openSheet('move',{from:own()})}),
  sell,cart:()=>{sell();A.cartOpen=true;render()},nothing:()=>{D.draft=null;go('sell',{order:null})},choose:two(i=>i.opts.length)&&(()=>{sell();add(two(i=>i.opts.length&&!i.out).id)}),weigh:two(i=>i.kg)&&(()=>{sell();openSheet('weigh',{id:two(i=>i.kg).id,g:'845'})}),held:w!=='tables'&&(()=>{sell();openSheet('held')}),unknown:()=>{sell();openSheet('unknown',{code:'8850000000017'})},me:()=>{sell();openSheet('me')},
  pay:()=>go('pay',{order:own()}),cash:()=>{go('pay',{order:own()});ACTS.how2('cash');ACTS.fast('usd:'+(Math.ceil(dueOf(cur())/1000)*1000+1000))},qr:()=>{go('pay',{order:own()});ACTS.how2('qr')},card:()=>{go('pay',{order:own()});ACTS.how2('card')},discount:()=>{go('pay',{order:own()});openSheet('discount')},share:()=>{go('pay',{order:own()});openSheet('share')},manager:()=>{go('pay',{order:own()});openSheet('manager',{text:L('Discount of 20%','បញ្ចុះតម្លៃ 20%')})},
  done:()=>{go('done',{bill:D.bills[0].no})},bills:()=>{go('bills');ACTS.seebill(D.bills[1].no)},print:()=>{go('bills');openSheet('print',{no:D.bills[0].no})},kitchen:()=>go('kitchen'),board:()=>go('board'),close:()=>{go('close');A.count={u20:3};render()},goods:()=>go('goods'),good:()=>{go('goods');openSheet('good',{id:T().items[0].id,out:false})},settings:()=>go('settings'),
  customer:()=>{go('pay',{order:own()});ACTS.how2('qr');live=packet();S.view='screen';render(true)},welcome:()=>{live={trade:S.trade,st:'idle'};S.view='screen';render(true)},
  ...Object.fromEntries((typeof EXTRA==='undefined'?[]:EXTRA).map(x=>[x.route,()=>go(x.route)]))
}).filter(([,f])=>f)};
window.NEEDS={tables:'tables',seat:'tables',booking:'tables',move:'tables',sell:'sell',cart:'sell',nothing:'sell',choose:'sell',weigh:'sell',held:'sell',unknown:'sell',me:'sell',pay:'pay',cash:'pay',qr:'pay',card:'pay',discount:'pay',share:'pay',manager:'pay',customer:'pay',welcome:'pay',done:'bills',bills:'bills',print:'bills',kitchen:'kitchen',board:'board',close:'close',count:'count',goods:'goods',good:'goods',settings:'settings',...Object.fromEntries((typeof EXTRA==='undefined'?[]:EXTRA).map(x=>[x.route,x.route]))};
window.show=(lang,role,place,mode)=>{shut();Object.assign(S,{lang,role,mode,motion:'off',view:'till',who:Object.values(FOLK).find(p=>p.role===role).id});fillDay();if(NEEDS[place]&&!may(NEEDS[place]))return false;PLACES().find(p=>p[0]===place)[1]();return true};`;

/* ---------- looking ---------- */
const hold = (p) => p.run(`const s=document.createElement('script');s.textContent=${JSON.stringify(`{${probe}}\n{${DAY}}`)};document.head.append(s);fillDay()`);
async function look(sizes, contrast) {
    const p = await open(url); await hold(p);
    for (const [w, h] of sizes) {
        await p.size(w, h, w < 721);
        for (const [at, what] of await p.run(`const out=[],roles=[...new Set(Object.values(FOLK).map(x=>x.role))];for(const lang of POS.langs)for(const role of roles)for(const [place] of PLACES())for(const mode of ${contrast ? "['light','dark']" : "['light']"}){
            if(place==='login'&&role!==roles[0])continue;const at=[place,role,lang,innerWidth+'x'+innerHeight,mode].join(' ');let list=[];
            try{if(!show(lang,role,place,mode))continue;await document.fonts.ready;list=${contrast ? "probeContrast().map(x=>'hard to read: '+x)" : 'probeLayout()'};
              const bad=document.body.innerText.match(/.{0,30}(NaN|undefined|Infinity|\\[object).{0,20}/);if(bad)list.push('broken text: '+bad[0].trim());
              for(const b of document.querySelectorAll('[data-act]')){if(b.dataset.act&&!ACTS[b.dataset.act])list.push('a button does nothing: '+b.dataset.act);if(b.dataset.act==='go'&&b.dataset.arg&&!may(b.dataset.arg))list.push('a button leads to a closed page: '+b.dataset.arg)}
              for(const i of document.images){await i.decode().catch(()=>list.push('broken picture: '+i.getAttribute('src')))}}catch(e){list.push('stops working: '+e.message)}
            out.push([at,null],...list.map(x=>[at,x]))}return out`)) { if (!what) views++; else if (what.startsWith('cut ')) short.add(what.slice(4)); else tell(what, at); }
    }
    p.errors.forEach((e) => tell(`script error: ${e.slice(0, 200)}`, 'console')); p.asked.filter((u) => /^https?:/.test(u)).forEach((u) => tell(`asks another site: ${u}`, 'network'));
    await p.close();
}
async function pictures() {
    if (!out) return; mkdirSync(out, { recursive: true }); const p = await open(url); await hold(p);
    for (const [w, h] of [[1280, 800], [390, 844]]) { await p.size(w, h, w < 721); for (const [place, role] of await p.run(`const roles=[...new Set(Object.values(FOLK).map(x=>x.role))].sort((a,b)=>(b==='manager')-(a==='manager'));return PLACES().map(([n])=>[n,roles.find(r=>{S.role=r;return !NEEDS[n]||may(NEEDS[n])})]).filter(x=>x[1])`)) { await p.run(`show(POS.langs[0],${JSON.stringify(role)},${JSON.stringify(place)},${JSON.stringify(j.choices.mode === 'dark' ? 'dark' : 'light')});await document.fonts.ready;await new Promise(r=>setTimeout(r,40))`); await p.shot(join(out, `${place}-${w}.png`)); } }
    await p.close();
}
await Promise.all([look([[1280, 800]], true), look([[360, 740], [390, 844], [740, 360], [844, 390]]), look([[768, 1024], [1024, 768], [1280, 800], [1366, 768], [1600, 900]]), pictures()]);
try { rmSync(tmp, { recursive: true, force: true }); } catch {} // the copy made above

/* ---------- the answer ---------- */
console.log(`${views} views opened.`);
if (short.size) console.log(`Shortened with … where the place is narrow (fine for a long name): ${[...short].slice(0, 5).join(', ')}${short.size > 5 ? ` and ${short.size - 5} more` : ''}`);
const left = stillSample(real); console.log(left.length ? `Still sample: ${left.join(', ')}` : 'Nothing is left from the sample.'); if (!real.api) console.log('Not connected yet: nothing is saved.');
if (out) console.log(`Pictures: ${out}. Look at them yourself, this script cannot judge taste.`);
const list = [...found.values()], line = (x) => `  ${x.what}   (${x.at}${x.n > 1 ? `, and ${x.n - 1} more views` : ''})`;
console.log(list.length ? `\n${list.length} PROBLEMS, the first place of each:\n${list.slice(0, 40).map(line).join('\n')}${list.length > 40 ? '\n  … repair these first, the others often go with them.' : ''}` : '\nNo problems found.');
process.exit(found.size ? 1 : 0);
