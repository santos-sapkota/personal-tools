import { chromium } from 'playwright-core'; import http from 'http'; import { readFileSync, existsSync } from 'fs'; import assert from 'assert/strict';
const R=new URL('../dist',import.meta.url).pathname,T={js:'text/javascript',css:'text/css',html:'text/html',png:'image/png',woff2:'font/woff2',webmanifest:'application/manifest+json'};
let hits=0;const srv=http.createServer((q,s)=>{hits++;let p=new URL(q.url,'http://x').pathname.replace(/^\/tools\//,'/');if(p.endsWith('/'))p+='index.html';const f=R+p;if(!existsSync(f)){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':T[f.split('.').pop()]||'text/plain'});s.end(readFileSync(f))}).listen(8123);
const b=await chromium.launch({executablePath:process.env.CH});const ctx=await b.newContext({viewport:{width:390,height:844},timezoneId:'Asia/Kathmandu',acceptDownloads:true});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push('PE '+e.message));p.on('console',m=>m.type()==='error'&&errs.push('CE '+m.text()));
const U='http://localhost:8123/tools/money/';const shot=n=>p.screenshot({path:`s-${n}.png`});const tx=s=>p.locator(s).innerText();
const tab=async h=>{await p.click(`.tabs a[href="#${h}"]`);await p.waitForSelector(`[data-v=${h}]:not([hidden])`)};const save=()=>p.click('#form .go');const closed=()=>p.waitForFunction(()=>!document.getElementById('dlg').open);
await p.goto(U);await p.waitForSelector('#first:not([hidden])');await shot('first');
assert.equal(await p.inputValue('#base0'),'NPR');
const acc=async(kind,name,bal,first)=>{first?await p.click(`[data-kind=${kind}]`):(await p.click('[data-do=addacc]'),await p.selectOption('#type',kind));await p.fill('#name',name);await p.fill('#bal',bal);await save();await closed()};
await acc('bank','Bank A','1,00,000',true);await acc('savings','Travel','5000');await acc('shares','Shares','20000');
assert.equal(await tx('#inacc'),'Rs 1,05,000');
const entry=async(type,o,pt)=>{await tab('home');await p.click('#add');await p.click(`[data-type=${type}]`);if(pt)await p.selectOption('#ptype',pt);for(const[k,v]of Object.entries(o)){const e=p.locator('#'+k);if(await e.evaluate(x=>x.tagName)==='SELECT')await e.selectOption(v);else await e.fill(v)}await save();await closed()};
const byName=async(sel,n)=>p.locator(sel+' option').evaluateAll((o,n)=>o.find(x=>x.textContent.startsWith(n)).value,n);
await entry('income',{amt:'90000',cat:'Salary'});
await entry('expense',{amt:'450.50',cat:'Food',note:'Lunch'});
await entry('lend',{amt:'52000',person:'Mum',topic:'Rent'},'hold');
await entry('lend',{amt:'10000',person:'Dad'},'give');
await entry('lend',{amt:'3000',person:'Hari'},'lend');
await entry('lend',{amt:'7000',person:'Sita',dir:'out'},'adjust');
assert.equal(await tx('#inacc'),'Rs 2,33,550');assert.equal(await tx('#yours'),'Rs 1,74,550');
// split
await tab('home');await p.click('#add');await p.click('[data-type=lend]');await p.selectOption('#ptype','split');await p.fill('#amt','900');await p.fill('#names','Asha, Bikash');assert.match(await tx('#mineis'),/300/);await save();await closed();
// validation
await p.click('#add');await save();assert.match(await tx('.err'),/above zero/);await p.fill('#amt','5');await p.selectOption('#cat','Other');await save();assert.match(await tx('.err'),/note/);await shot('form');await p.click('[data-do=close]');
// pass on rent
await tab('people');await shot('people-own');await p.click('[data-person=Mum]');await p.click('text=Pass on');assert.equal(await p.inputValue('#amt'),'52000');await save();await closed();assert.match(await tx('#pone'),/Nothing open/);
await p.goBack();assert.equal(await p.evaluate(()=>location.hash),'#people');
await p.click('[data-person=Sita]');await p.click('[data-shut]');await p.waitForSelector('text=Closed. No account changed.');
await p.click('[data-do=rename]');await p.fill('#to','Sita Di');await save();await closed();assert.match(await tx('#pone h1'),/Sita Di/);
// reload keeps
await p.reload();await p.waitForSelector('#main:not([hidden])');await tab('home');assert.equal(await tx('#inacc'),'Rs 1,80,650');
// edit / delete / undo
await tab('entries');await p.fill('#q','lunch');assert.equal(await p.locator('#list .row').count(),1);await p.click('#list .row');await p.fill('#amt','500');await save();await closed();assert.match(await tx('#list'),/Rs 500/);
await p.click('#list .row');await p.click('[data-do=del]');await closed();assert.match(await tx('#list'),/Nothing matches/);await p.click('#toast button');await p.waitForSelector('#list .row');await p.fill('#q','');
// family + rename in family
await p.click('#gear');await p.click('[data-do=family]');await p.fill('#n0','Dad');await p.fill('#g0','1000');await p.fill('#n1','Mum');await p.fill('#tog','Asha');await save();await closed();await shot('options');
await tab('reports');await p.click('[data-rep=f]');assert.match(await tx('#famlist'),/Dad[\s\S]*Rs 10,000/);
await p.click('[data-rep=w]');assert.match(await tx('#went'),/still yours/);await shot('went-own');
// backup, wipe, restore
await p.click('#gear');const[dl]=await Promise.all([p.waitForEvent('download'),p.click('[data-do=backup]')]);await dl.saveAs('b.json');const before=await p.evaluate(()=>document.getElementById('inacc').textContent);
const[d2]=await Promise.all([p.waitForEvent('download'),p.click('[data-do=csv]')]);await d2.saveAs('e.csv');console.log(readFileSync('e.csv','utf8').split('\r\n').slice(0,3).join('\n'));
await p.click('#opts [data-do=wipe]');await save();await closed();await p.waitForSelector('#first:not([hidden])');
await p.setInputFiles('#file',{name:'x.json',mimeType:'application/json',buffer:Buffer.from('{"app":"x"}')});await p.waitForSelector('text=nothing was changed');
await p.setInputFiles('#file','b.json');await p.waitForSelector('#dlg[open]');await save();await closed();assert.equal(await tx('#inacc'),before);
// second tab sees changes
const p2=await ctx.newPage();await p2.goto(U);await p2.waitForSelector('#main:not([hidden])');await entry('expense',{amt:'100'});await p2.waitForFunction(x=>document.getElementById('inacc').textContent!==x,before);await p2.close();
// offline
await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();srv.closeAllConnections();srv.close();await ctx.setOffline(true);
await p.reload();await p.waitForSelector('#main:not([hidden])');const v0=await tx('#inacc');await entry('expense',{amt:'50'});await p.goto(U+'#add');await p.reload();await p.waitForSelector('#main:not([hidden])');assert.notEqual(await tx('#inacc'),v0);assert.equal(await p.evaluate(()=>document.fonts.check('16px Figtree')),true);await p.goto('http://localhost:8123/tools/');await p.waitForURL('**/tools/money/');await p.waitForSelector('#main:not([hidden])');console.log('offline ok, launcher ok');
await p.evaluate(()=>document.getElementById('dlg').close());
// example data, all screens, phone small/desktop/dark
await p.click('#gear');await p.click('#opts [data-do=wipe]');await save();await closed();await p.click('[data-do=example]');
const over=async n=>{const w=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);if(w[0]>w[1])errs.push('overflow '+n+w)};
for(const[n,w,h]of[['p',390,844],['s',340,700],['d',1280,900]]){await p.setViewportSize({width:w,height:h});await p.emulateMedia({colorScheme:n==='s'?'dark':'light'});
 await tab('home');await p.evaluate(()=>document.getElementById('how').open=true);await over(n+'home');await shot(n+'-home');await tab('people');await over(n+'people');await shot(n+'-people');await p.click('[data-person="Mira Aunty"]');await p.waitForSelector('[data-v=person]:not([hidden])');await over(n+'person');await shot(n+'-person');await tab('entries');await over(n+'ent');await shot(n+'-entries');
 await tab('reports');for(const r of'mwsft'){await p.click(`[data-rep=${r}]`);if(r==='w')await p.selectOption('#wspan','a');await over(n+r);await p.screenshot({path:`s-${n}-r${r}.png`,fullPage:r==='w'})}}
await p.setViewportSize({width:390,height:844});await ctx.setOffline(false);await p.goto(new URL('../preview/index.html',import.meta.url).href);await p.waitForSelector('#main:not([hidden])');await p.click('[data-do=example]');await p.waitForSelector('#full:not([hidden])');assert.equal(await tx('#inacc'),'Rs 5,87,690');await p.evaluate(()=>document.fonts.ready);await shot('preview');
console.log('errors',errs);await b.close();
