// Every screen of the preview in its different states, and a page to look at them in. Used by test.mjs.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { alone } from '../build-preview.mjs';
import { open } from './browser.mjs';

// The till of the preview without its panel, in a browser of its own. put(choices, screen, script) shows one state.
export async function till(w = 1280, h = 800, phone = false) {
    const dir = mkdtempSync(join(tmpdir(), 'pos-till-')), file = join(dir, 'till.html'); writeFileSync(file, alone());
    const b = await open(pathToFileURL(file).href, w, h), end = b.close; if (phone) await b.size(w, h, true);
    b.close = async () => { await end(); try { rmSync(dir, { recursive: true, force: true }); } catch {} };
    await b.run(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'probe.js'), 'utf8') + `
window.put=(st,route,code)=>{ shut(); Store.on=false; Store.state='start'; Object.keys(DAY).forEach(k=>delete DAY[k]); Object.assign(S,{trade:'restaurant',look:'warm',tone:'clay',mode:'light',font:'clear',motion:'off',fly:'picture',lang:'en',role:'cashier',nav:1,sign:1,floor:1,cats:1,menu:1,cart:1,pay:1,kitchen:1,screen:1,paper:1,touch:'normal',hand:'right',sound:'off',roll:80,view:'till'},st); load(); visit(route); if(code) (0,eval)(code); }`);
    return b;
}

// [choices, screen, script that brings it into the state]
export const VIEWS=[];
const A=(st,r,c)=>VIEWS.push([st,r,c]);
for(const n of [1,2,3]){ A({sign:n},'login'); A({sign:n},'login',"ACTS.face('vanna')"); A({floor:n},'tables'); A({floor:n},'tables','ACTS.area("1")'); A({kitchen:n,role:'manager'},'kitchen'); A({pay:n},'pay'); A({pay:n},'pay',"ACTS.how2('cash');ACTS.fast('usd:2000')"); A({pay:n},'pay',"ACTS.how2('cash');ACTS.fast('usd:1000')"); A({pay:n},'pay',"ACTS.how2('qr')"); A({pay:n},'pay',"ACTS.how2('card')"); A({paper:n},'done'); A({paper:n,roll:58},'bills',"ACTS.seebill(D.bills[1].no)");
 for(const [t,s] of [['cafe',1],['mart',2],['restaurant',3]]) A({screen:n,trade:t},'screen'); A({screen:n,trade:'cafe',view:'screen'},'sell',"live={trade:'cafe',st:'idle'};render(true)"); A({screen:n,trade:'cafe',view:'screen'},'sell',"live={trade:'cafe',st:'done',total:425,back:{usd:500,khr:3100},how:'cash',no:31};render(true)"); A({screen:n,trade:'cafe',view:'screen'},'pay',"ACTS.how2('qr');live=packet();render(true)");
 for(const t of ['restaurant','cafe','mart','clothes']){ A({trade:t,menu:n,cart:n,nav:n},'sell','if(isPhone())0'); A({trade:t,cats:n,menu:(n%3)+1,cart:((n+1)%3)+1,nav:((n+1)%3)+1},'sell'); } A({cart:n,trade:'cafe'},'sell','ACTS.cartopen()'); A({cart:n},'sell','D.draft=null;A.order=null;A.cartOpen=true;render()'); A({nav:n,role:'waiter'},'sell'); }
A({trade:'cafe',cats:3},'sell','ACTS.cat("0")'); A({trade:'cafe'},'sell','A.q="zzz";render()'); A({trade:'mart',hand:'left',touch:'big'},'sell'); A({touch:'big',hand:'left'},'sell');
A({},'count','ACTS.aslast()'); A({},'close'); A({},'close','ACTS.aslast()'); A({},'settings'); A({},'settings','ACTS.flip("offline")'); A({},'board'); A({trade:'cafe'},'board'); A({role:'manager'},'kitchen','D.tickets=[];render()');
for(const c of ["openSheet('seat',{code:'5',n:2})","openSheet('seat',{code:'7',n:2})","openSheet('move',{from:orderAt('3').id})","openSheet('discount')","openSheet('share')","ACTS.pickline(cur().lines[0].k);openSheet('share')","openSheet('me')","openSheet('manager',{text:'Discount of 20%'})","openSheet('print',{no:D.bills[0].no})","openSheet('sentline',{line:cur().lines[0].k,why:1})"]) A({},/share|discount|pickline/.test(c)?'pay':'sell',c);
A({trade:'cafe'},'sell','add(2)'); A({trade:'cafe'},'sell',"openSheet('held')"); A({trade:'mart'},'sell','add(17)'); A({trade:'mart'},'sell','ACTS.edit(cur().lines[0].k)'); A({trade:'mart'},'sell',"openSheet('unknown',{code:'8850000000017'})"); A({trade:'clothes'},'sell','add(11)');
A({role:'manager'},'goods'); A({role:'manager',trade:'mart'},'goods','A.q="a";render()'); A({role:'manager'},'goods',"openSheet('good',{id:5,out:false})"); A({role:'manager',trade:'mart'},'goods',"D.own.push({id:99,cat:0,name:['Candle','Candle'],price:125,pic:['bag','#8b98a8'],opts:[],code:'8850000000017'});openSheet('good',{id:99,out:true})");
A({},'tables',"openSheet('booking',{code:'5'})"); A({},'sell',"D.orders.find(o=>o.table==='G3')&&go('sell',{order:orderAt('G3').id})"); A({},'login',"Store.on=true;Store.state='device';render(true)"); A({},'login',"Store.on=true;Store.state='lost';render(true)"); A({sign:2},'login',"Store.on=true;Store.state='out';render(true)"); A({},'bills',"D.bills[0].refund=true;ACTS.seebill(D.bills[0].no)");
