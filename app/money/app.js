import { TYPES, KINDS, CATS, INC, CURS, r2, iso, today, dt, addM, uid, plus, parse, fmt, stateOf, toBase, effect, topicOf, compute, spend,
  whereItWent, familyReport, tripReport, renamePerson, backupText, readBackup, csvText } from './core.js';
import * as store from './store.js';
import { example } from './example.js';

const $ = i => document.getElementById(i), all = s => document.querySelectorAll(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const DATE = { day: 'numeric', month: 'short', year: 'numeric' };
const day = (s, o = DATE) => dt(s).toLocaleDateString('en-GB', o);
const mname = (m, o = { month: 'long', year: 'numeric' }) => day(m, o);
const PEOPLE = ['give', 'hold', 'lend', 'borrow', 'repay', 'split', 'adjust'], TOPICAL = ['lend', 'borrow', 'repay', 'split', 'adjust', 'hold'];
const inPreview = !!globalThis.MONEY_PREVIEW;

let D, S, accs, txs, C;                    /* everything on the device, and what it adds up to */
let F = null;                              /* the form that is open */
let who = null, shown = 40, rep = 'm', month = today().slice(0, 7), year = +today().slice(0, 4), wspan = 'm', busy = false;
let guess = 'USD';
try { const z = Intl.DateTimeFormat().resolvedOptions().timeZone; guess = /Kat(h)?mandu/.test(z) ? 'NPR' : /Calcutta|Kolkata/.test(z) ? 'INR' : 'USD'; } catch { /* keep USD */ }

const base = () => S.base || $('base0').value || guess;
const money = (n, c = base()) => fmt(n, c), whole = n => fmt(Math.round(n), base());
const B = (n, c, r) => toBase(S, n, c, r);
const accName = i => accs.get(i)?.name || 'Removed account';
const line = (a, b, cls = '') => `<p class="sum ${cls}"><span>${esc(a)}</span><span class="num">${esc(b)}</span></p>`;
const lines = m => [...m].filter(x => Math.round(x[1])).sort((a, b) => b[1] - a[1]).map(([k, v]) => line(k, whole(v))).join('');
const openIds = box => new Set([...$(box).querySelectorAll('details[open]')].map(d => d.dataset.id));

function rebuild() {
  D = stateOf(store.records); ({ S, accs, txs } = D);
  if (!S.base) S.base = accs.size ? 'NPR' : null;
  C = compute({ ...D, S: { ...S, base: base() } });
  render();
}
const state = () => ({ S: { ...S, base: base() }, accs, txs });
async function save(changes, loc) { await store.commit(changes, loc); rebuild(); }
const why = e => e?.name === 'QuotaExceededError' ? 'This device is out of space, so that wasn’t saved. Free some space and try again.' : 'That didn’t save. Close and reopen the app, then try again.';

/* ---------- Screens ---------- */
function render() {
  const opt = a => [...new Set(a)].map(p => `<option value="${esc(p)}">`).join('');
  $('first').hidden = accs.size > 0; $('full').hidden = !accs.size;
  $('l-names').innerHTML = opt([...S.family, ...C.top.keys()]);
  $('l-topics').innerHTML = opt([...C.top.values()].flatMap(m => [...m.keys()]));
  $('l-subs').innerHTML = opt(txs.map(t => t.project).filter(Boolean));
  all('.need').forEach(b => { b.disabled = !accs.size; });
  renderHome(); renderPeople(); renderPerson(); renderFilters(); renderList(); renderReports(); renderOptions();
}
const monthOf = m => C.mon.get(m) || { inn: 0, out: 0, given: 0, cats: new Map() };

function renderHome() {
  const n = C.now, m = monthOf(today().slice(0, 7)), kept = m.inn - m.out - m.given, pct = m.inn > 0 ? Math.max(0, Math.min(1, kept / m.inn)) : 0;
  $('inacc').textContent = whole(n.inAcc); $('yours').textContent = whole(n.yours); $('month').textContent = `${whole(m.out)} spent this month`;
  $('howsum').innerHTML = line('In accounts', money(n.inAcc)) + (n.owe ? line('You owe people', money(-n.owe)) : '') + (n.held ? line('You’re holding for others', money(-n.held)) : '') + (n.cards ? line('Credit cards to pay', money(-n.cards)) : '')
    + line('Really yours', money(n.yours), 'all') + (n.owed ? line('People owe you', '+ ' + money(n.owed)) : '') + (n.shares ? line('Shares, at the price you paid', '+ ' + money(n.shares)) : '') + (n.owed || n.shares ? line('With those included', money(n.worth), 'all') : '');
  let s = '', y0 = 270 - 148 * pct;
  for (let y = 264, r = 0; y > y0; y -= 11, r++) for (let x = 132 + (r % 2) * 20; x < 300; x += 40) s += `<ellipse cx="${x}" cy="${y + 4}" rx="21" ry="9" fill="#d99a12"/><ellipse cx="${x}" cy="${y}" rx="21" ry="9" fill="#ffca45"/>`;
  $('coins').innerHTML = s; $('pig').setAttribute('aria-label', `Piggy bank: ${Math.round(pct * 100)}% of this month’s income kept`);

  const was = openIds('cards'), hid = [...accs].filter(x => x[1].hidden);
  const row = ([id, a]) => {
    const b = C.bal.get(id), cr = a.type === 'credit'; let more = '', act = '';
    if (cr) {
      if (a.limit) more += `<p>${esc(money(a.limit + Math.min(0, b), a.cur))} of ${esc(money(a.limit, a.cur))} limit left</p>`;
      if (a.due && b < 0) more += `<p>${dueText(a.due)}</p>`;
      act = `<button data-new="transfer" data-to="${esc(id)}">Pay bill</button>`;
    }
    if (a.type === 'dollar') {
      if (S.rate && a.cur !== base()) more += `<p>About ${esc(money(b * S.rate))}</p>`;
      if (a.limit) more += `<p>${esc(money(C.load.get(id) || 0, a.cur))} of ${esc(money(a.limit, a.cur))} loaded this year</p>`;
      act = `<button data-new="transfer" data-to="${esc(id)}">Load</button><button data-do="rate">Dollar rate</button>`;
    }
    if (a.type === 'shares') more += '<p>Counted at the price you paid, and kept out of “In accounts”.</p>';
    return `<details data-id="${esc(id)}" ${was.has(id) ? 'open' : ''}><summary class="row"><span>${esc(a.name)}</span><span><b class="num">${esc(money(cr && b < 0 ? -b : b, a.cur))}</b>${cr && b < 0 ? '<small>you owe</small>' : ''}</span></summary><div class="open">${more}<div class="acts">${act}<button data-see="${esc(id)}">See entries</button><button data-acc="${esc(id)}">Edit</button></div></div></details>`;
  };
  $('cards').innerHTML = [...accs].filter(x => !x[1].hidden).map(row).join('') + (hid.length ? `<details data-id="+hid" ${was.has('+hid') ? 'open' : ''}><summary class="row"><span class="soft">Hidden accounts (${hid.length})</span></summary>${hid.map(row).join('')}</details>` : '');

  const note = (t, b) => `<div class="note"><p>${t}</p>${b || ''}</div>`; let h = '';
  if (store.local.example) h += note('This is example data with made-up names.', '<button data-do="wipe">Clear it and start</button>');
  else if (accs.size && !store.durable && !inPreview) h += note('This browser won’t let the app save. Anything you enter will be lost when you close it. Open it in a normal window, not a private one.');
  else if (accs.size && !inPreview && unsaved() && Date.now() - (store.local.backedUp || store.local.began || Date.now()) > 7 * 864e5) h += note(`${unsaved()} change${unsaved() > 1 ? 's' : ''} not in a backup yet.`, '<button data-do="backup">Save a backup</button>');
  if (C.missing) h += note('Set a dollar rate so your $ amounts are counted.', '<button data-do="rate">Set rate</button>');
  $('notes').innerHTML = h;
}
const unsaved = () => { const at = store.local.backedUp || 0; let n = 0; for (const r of store.records.values()) if (r.u > at) n++; return n; };
function dueText(d) {
  const n = new Date(), mk = m => new Date(n.getFullYear(), m, Math.min(d, new Date(n.getFullYear(), m + 1, 0).getDate())), t0 = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  let x = mk(n.getMonth()); if (x < t0) x = mk(n.getMonth() + 1);
  const k = Math.round((x - t0) / 864e5); return k ? `Due in ${k} day${k > 1 ? 's' : ''}` : 'Due today';
}

const sayBal = (v, c, h) => v ? `${v > 0 ? 'owes you' : h ? 'you hold' : 'you owe'} ${money(Math.abs(v), c)}` : 'settled';
function renderPeople() {
  const net = p => [...C.top.get(p).values()].reduce((a, m) => a + [...m].reduce((x, [c, v]) => x + B(v, c), 0), 0);
  const live = p => [...C.top.get(p)].filter(([, m]) => [...m.values()].some(Boolean));
  const names = [...C.top.keys()], n = C.now;
  $('pplsum').textContent = names.length ? `You’re owed ${money(n.owed)}. You owe ${money(n.owe)}${n.held ? ` and hold ${money(n.held)} for others` : ''}.` : 'People you lend to, borrow from, split bills with or hold money for will appear here.';
  const row = p => {
    const v = r2(net(p)), t = live(p).map(x => x[0]).filter(x => x !== 'General');
    const mixed = live(p).length && !v;
    return `<button class="row" data-person="${esc(p)}"><span>${esc(p)}${t.length ? `<small>${esc(t.join(', '))}</small>` : ''}</span><span><b class="num">${esc(money(Math.abs(v)))}</b><small>${v > 0 ? 'owes you' : v < 0 ? (live(p).every(x => C.isHeld(p, x[0])) ? 'you hold' : 'you owe') : mixed ? 'evens out' : 'settled'}</small></span></button>`;
  };
  const a = names.filter(p => live(p).length).sort((x, y) => Math.abs(net(y)) - Math.abs(net(x))), b = names.filter(p => !live(p).length), was = openIds('people');
  $('people').innerHTML = a.map(row).join('') + (b.length ? `<details data-id="+set" ${was.has('+set') ? 'open' : ''}><summary class="row"><span class="soft">Settled (${b.length})</span></summary>${b.map(row).join('')}</details>` : '');
}
function renderPerson() {
  if (!who || !C.top.has(who)) { $('pone').innerHTML = ''; if (location.hash === '#person') location.replace('#people'); return; }
  const run = {}, hist = [...txs].reverse().flatMap(t => effect(t).ppl.filter(x => x[0] === who).map(x => {
    const tp = topicOf(t), k = tp + x[1]; run[k] = r2((run[k] || 0) + x[2]);
    return `<button class="row" data-edit="${esc(t.id)}"><span>${esc(rowOf(t).h)}<small>${esc(day(t.date))}, ${esc(tp)}</small></span><span><b class="num">${x[2] > 0 ? '+' : '−'}${esc(money(Math.abs(x[2]), x[1]))}</b><small>${esc(sayBal(run[k], x[1], C.isHeld(who, tp)))}</small></span></button>`;
  })).reverse().join('');
  const live = [...C.top.get(who)].flatMap(([k, m]) => [...m].filter(x => x[1]).map(([c, v]) => {
    const h = C.isHeld(who, k) && v < 0, at = `data-t="${esc(k)}" data-c="${esc(c)}" data-v="${v}"`;
    return `<div class="row"><span>${esc(k)}<small>${v > 0 ? 'Owes you' : h ? 'You’re holding this' : 'You owe'}</small></span><b class="num">${esc(money(Math.abs(v), c))}</b></div><div class="acts" style="padding:10px 0 18px"><button data-new="repay" ${at}>${h ? 'Pass on' : 'Settle'}</button><button class="txt" data-shut ${at}>Close without paying</button></div>`;
  })).join('');
  $('pone').innerHTML = `<a href="#people" style="color:var(--hot);font-weight:600;text-decoration:none;display:inline-block;padding:10px 0">‹ People</a><div class="top"><h1>${esc(who)}</h1><button data-do="rename">Rename</button></div>${live || '<p class="soft">Nothing open.</p>'}<h2 class="lab">History</h2>${hist}`;
}

function rowOf(t) {
  const e = effect(t), c = t.cur; let h = t.note, m = '', v = t.amt, sign = '−';
  switch (t.type) {
    case 'income': h ||= t.cat; m = `${t.cat} into ${accName(t.acc)}`; sign = '+'; break;
    case 'expense': h ||= t.cat; m = `${t.cat} from ${accName(t.acc)}`; break;
    case 'transfer': h ||= 'Transfer'; m = `${accName(t.acc)} to ${accName(t.to)}` + (t.fee ? `, fee ${money(t.fee, c)}` : ''); sign = ''; break;
    case 'split': h ||= t.cat; v = e.out; m = t.paidBy === 'them' ? `${t.person} paid ${money(t.amt, c)}, this is your share` : `Your share of ${money(t.amt, c)}, with ${(t.shares || []).map(s => s.p).join(', ')}`; break;
    case 'lend': h ||= 'Lent to ' + t.person; m = `To ${t.person} from ${accName(t.acc)}`; break;
    case 'borrow': h ||= 'Borrowed from ' + t.person; m = `From ${t.person} into ${accName(t.acc)}`; sign = '+'; break;
    case 'repay': sign = t.dir === 'out' ? '−' : '+'; h ||= t.dir === 'out' ? (C.isHeld(t.person, topicOf(t)) ? 'Passed on to ' : 'Paid back ') + t.person : t.person + ' paid you back'; m = `${t.person}, ${accName(t.acc)}`; break;
    case 'adjust': sign = ''; h ||= t.reason === 'close' ? 'Closed without paying' : 'Old balance'; m = t.person + ', no money moved'; break;
    case 'give': h ||= 'Given to ' + t.person; m = `Given to ${t.person} from ${accName(t.acc)}`; break;
    case 'hold': sign = '+'; h ||= 'Held for ' + t.person; m = `Held for ${t.person}, into ${accName(t.acc)}`; break;
  }
  if (t.type === 'expense' && t.fw && t.fw !== 'Me') m += t.fw === 'Together' ? ', together' : `, for ${t.fw}`;
  if (t.topic && t.topic !== 'General') m += `, ${t.topic}`;
  if (t.project) m += `, ${t.project}`;
  return { h, m, v: sign + money(v, c) };
}
function renderFilters() {
  const a = $('fa').value, p = $('fm').value;
  $('fa').innerHTML = '<option value="">All accounts</option>' + [...accs].map(([i, x]) => `<option value="${esc(i)}">${esc(x.name)}</option>`).join(''); $('fa').value = accs.has(a) ? a : '';
  const ms = [...new Set(txs.map(t => t.date.slice(0, 7)))];
  $('fm').innerHTML = '<option value="">All time</option>' + ms.map(m => `<option value="${m}">${mname(m)}</option>`).join(''); $('fm').value = ms.includes(p) ? p : '';
}
function renderList() {
  const q = $('q').value.trim().toLowerCase(), ft = $('ft').value, fa = $('fa').value, fm = $('fm').value;
  const L = txs.filter(t => (!ft || t.type === ft) && (!fa || t.acc === fa || t.to === fa) && (!fm || t.date.startsWith(fm))
    && (!q || [rowOf(t).h, rowOf(t).m, TYPES[t.type], t.amt, money(t.amt, t.cur)].join(' ').toLowerCase().includes(q)));
  let d = '', h = '';
  for (const t of L.slice(0, shown)) {
    if (t.date !== d) { d = t.date; h += `<p class="day">${d === today() ? 'Today' : esc(day(d, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }))}</p>`; }
    const r = rowOf(t); h += `<button class="row" data-edit="${esc(t.id)}"><span>${esc(r.h)}<small>${esc(r.m)}</small></span><b class="num">${esc(r.v)}</b></button>`;
  }
  $('list').innerHTML = h ? h + (L.length > shown ? `<p style="padding-top:16px"><button data-do="more">Show ${Math.min(40, L.length - shown)} more</button></p>` : '') : `<p class="soft" style="padding-top:16px">${txs.length ? 'Nothing matches.' : 'Your entries will appear here, newest first. Tap one to edit, copy or delete it.'}</p>`;
}

function renderReports() {
  for (const k of 'mwsft') $('rep' + k).hidden = k !== rep;
  all('[data-rep]').forEach(b => b.setAttribute('aria-pressed', b.dataset.rep === rep));
  ({ m: repMonth, w: repWent, s: repSix, f: repFamily, t: repTrips })[rep]();
}
const bar = (label, val, pct, cls = '', extra = '') => `<div class="cat"><p><span>${esc(label)}</span><b class="num">${esc(val)}${extra}</b></p><div class="track"><i class="${cls}" style="width:${Math.max(0, Math.min(100, pct))}%"></i></div></div>`;
function repMonth() {
  const m = monthOf(month), rw = $('rw').value, o = ['Me', 'Together', ...S.family]; let cats = m.cats;
  $('rw').innerHTML = '<option value="">Everyone</option>' + o.map(x => `<option ${x === rw ? 'selected' : ''}>${esc(x)}</option>`).join('');
  if (o.includes(rw)) { cats = new Map(); for (const t of txs) if (t.date.startsWith(month)) { const x = spend(state().S, t); if (x.fw === rw && x.v) plus(cats, x.cat, x.v); } }
  $('mname').textContent = mname(month);
  $('msum').textContent = `${whole(m.inn)} in, ${whole(m.out)} spent, ${m.given ? whole(m.given) + ' given, ' : ''}${whole(m.inn - m.out - m.given)} kept`;
  const bud = new Map((o.includes(rw) ? [] : S.budgets).map(b => [b.c, b.a]));
  const rows = [...new Set([...cats.keys(), ...bud.keys()])].map(c => [c, cats.get(c) || 0, bud.get(c)]).sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...rows.map(r => r[1]));
  const bars = rows.map(([c, v, b]) => bar(c, money(v), v / (b || mx) * 100, b && v > b ? 'over' : '', b ? `<span class="soft"> of ${esc(money(b))}</span>` : ''));
  $('cats').innerHTML = bars.slice(0, 6).join('') + (bars.length > 6 ? `<details><summary class="soft" style="margin-bottom:14px">${bars.length - 6} more</summary>${bars.slice(6).join('')}</details>` : '') || '<p class="soft">No spending in this month.</p>';
}
function repWent() {
  $('wspan').value = wspan; $('wnav').hidden = wspan === 'a'; $('wname').textContent = wspan === 'y' ? year : mname(month);
  const pre = wspan === 'a' ? '' : wspan === 'y' ? year + '-' : month, w = whereItWent(state(), d => d.startsWith(pre)), was = openIds('went');
  if (!w.total) { $('went').innerHTML = '<p class="soft mid">Nothing moved in this period.</p>'; return; }
  const pc = v => { const p = v / w.total * 100; return p < 1 ? 'under 1%' : Math.round(p) + '%'; };
  const item = (x, side) => {
    const b = bar(x.n, whole(x.v), x.v / w.total * 100, x.kept && side === 'o' ? 'kept' : '', side === 'o' ? `<span class="soft"> ${pc(x.v)}</span>` : ''), id = side + x.n;
    return x.parts && (x.parts.size > 1 || x.n === 'Family' || x.n === 'Other people') ? `<details class="flow" data-id="${esc(id)}" ${was.has(id) ? 'open' : ''}><summary>${b}</summary><div style="margin:-4px 0 16px">${lines(x.parts)}</div></details>` : b;
  };
  const share = w.income > 0 ? Math.round(w.kept / w.income * 100) : 0;
  const say = w.income <= 0 ? `You used ${whole(w.used)} and had no income in this time.` : w.kept >= 0 ? `Of ${whole(w.income)} you earned, ${whole(w.used)} was used and ${whole(w.kept)} (${share}%) is still yours.` : `You used ${whole(-w.kept)} more than the ${whole(w.income)} you earned.`;
  const other = r2(w.out.reduce((a, x) => a + (x.kept ? x.v : 0), 0) - Math.max(0, w.kept));
  $('went').innerHTML = `<p style="font-size:18px;margin:14px 0 6px">${esc(say)}</p><p class="soft small">Pink bars are money that went into accounts, savings, shares, loans or debts, not spent.${other >= 1 ? ` ${esc(whole(other))} of it came from borrowing, cards, money you hold or what you already had.` : ''} Tap a line to see what’s inside.</p>
   <h2 class="lab" style="margin-bottom:12px">Came in: ${esc(whole(w.totalIn))}</h2>${w.inn.map(x => item(x, 'i')).join('')}<h2 class="lab" style="margin-bottom:12px">Went to: ${esc(whole(w.total))}</h2>${w.out.map(x => item(x, 'o')).join('')}`;
}
function repSix() {
  const ms = [-5, -4, -3, -2, -1, 0].map(i => addM(month, i)), top = Math.max(1, ...ms.flatMap(k => [monthOf(k).inn, monthOf(k).out]));
  $('six').innerHTML = ms.map(k => { const x = monthOf(k), t = `${mname(k)}: income ${whole(x.inn)}, spending ${whole(x.out)}`; return `<button class="mo" data-open-month="${k}" title="${esc(t)}" aria-label="${esc(t)}"><span><i style="height:${x.inn / top * 100}%"></i><i style="height:${x.out / top * 100}%"></i></span>${esc(mname(k, { month: 'short' }))}</button>`; }).join('');
  $('tab').innerHTML = '<thead><tr><th>Month</th><th>Income</th><th>Spent</th><th>Given</th><th>Kept</th></tr></thead>' + ms.reverse().map(k => { const x = monthOf(k); return `<tr><td>${esc(mname(k, { month: 'short', year: 'numeric' }))}</td>${[x.inn, x.out, x.given, x.inn - x.out - x.given].map(v => `<td>${esc(Math.round(v).toLocaleString('en-IN'))}</td>`).join('')}</tr>`; }).join('');
}
function repFamily() {
  const was = openIds('famlist'); $('yname').textContent = year;
  $('famlist').innerHTML = [...familyReport(state(), year)].map(([n, p]) => {
    const bf = S.before[n];
    return `<details data-id="${esc(n)}" ${was.has(n) ? 'open' : ''}><summary class="row"><span>${esc(n)}</span><b class="num">${esc(whole(p.total))}</b></summary><div class="open"><div>${lines(p.parts) || '<p>Nothing this year.</p>'}</div>${p.together ? `<p>Also ${esc(whole(p.together))} spent together, not counted above.</p>` : ''}${bf ? `<p>Before this app: ${esc(money(bf))}</p>` : ''}</div></details>`;
  }).join('') || '<p class="soft">Add your family in Settings to see what you provide for each person.</p><p style="margin-top:12px"><button data-do="family">Add family</button></p>';
}
function repTrips() {
  const was = openIds('trips'), o = { day: 'numeric', month: 'short' };
  $('trips').innerHTML = tripReport(state()).map(([n, p]) => `<details data-id="${esc(n)}" ${was.has(n) ? 'open' : ''}><summary class="row"><span>${esc(n)}<small>${esc(day(p.from, o))}${p.from === p.to ? '' : ' to ' + esc(day(p.to, o))}</small></span><b class="num">${esc(whole(p.total))}</b></summary><div class="open"><div>${lines(p.parts)}</div></div></details>`).join('') || '<p class="soft">Add a trip or project to an entry and it shows up here.</p>';
}

function renderOptions() {
  const row = (k, a, b) => `<button class="row" data-do="${k}"><span>${a}<small>${b}</small></span></button>`, at = store.local.backedUp, n = unsaved();
  $('opts').innerHTML = row('family', 'Family', esc(S.family.join(', ')) || 'Add the people you provide for')
    + (base() === 'USD' ? '' : row('rate', 'Dollar rate', S.rate ? esc(`$1 is ${money(S.rate)}`) : 'Not set')) + row('budget', 'Monthly budgets', S.budgets.length ? `${S.budgets.length} set` : 'None set')
    + '<h2 class="lab">Your records</h2>' + row('backup', inPreview ? 'Copy a backup' : 'Save a backup', at ? `Last saved ${esc(day(iso(new Date(at))))}${n ? `, ${n} change${n > 1 ? 's' : ''} since` : ''}` : 'Not saved yet. Keep the file somewhere safe, such as your Drive.')
    + row('restore', 'Open a backup', 'Replaces everything on this device') + (inPreview ? '' : row('csv', 'Export entries for Excel', 'One line for each entry')) + row('wipe', store.local.example ? 'Clear the example data' : 'Erase everything', store.local.example ? 'Start with an empty app' : 'Removes all records from this device')
    + `<p class="soft small" style="margin-top:28px">${inPreview ? 'This is a preview of the app. What you enter here may not be kept.' : 'Your records are kept only on this device and never sent anywhere. Phone and computer don’t share records yet, so use one of them until sync is added.'}</p>`;
}

/* ---------- Forms ---------- */
let tt;
function toast(m, act, label = 'Undo') {
  const x = $('toast'), b = x.lastElementChild; x.firstElementChild.textContent = m; b.hidden = !act; b.textContent = label;
  b.onclick = () => { x.hidden = true; act(); }; x.hidden = false; clearTimeout(tt); if (label === 'Undo') tt = setTimeout(() => { x.hidden = true; }, act ? 9000 : 4000);
}
const undo = fn => () => fn().catch(e => toast(why(e)));
const f = (k, l, o = {}) => `<label for="${k}">${esc(l)}${o.sel ? `<select id="${k}" data-k="${k}">${o.sel.map(([v, n]) => `<option value="${esc(v)}" ${String(F[k] ?? '') === String(v) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : `<input id="${k}" data-k="${k}" type="${o.type || 'text'}" ${o.num ? 'inputmode="decimal"' : ''} ${o.list ? `list="l-${o.list}"` : ''} maxlength="${o.max || 200}" placeholder="${esc(o.ph || '')}" value="${esc(F[k] ?? '')}">`}${o.hint ? `<small>${esc(o.hint)}</small>` : ''}</label>`;
const curOf = () => F.type === 'adjust' || (F.type === 'split' && F.paidBy === 'them') ? F.cur || base() : accs.get(F.acc)?.cur || base();
const same = (list, p) => list.find(x => x && x.toLowerCase() === p.toLowerCase());
const canon = p => { p = String(p || '').trim().replace(/\s+/g, ' ').slice(0, 60); return same([...S.family, ...C.top.keys(), ...txs.map(t => t.fw)], p) || p; };
const sharers = () => [...new Set(String(F.names || '').split(',').map(canon).filter(Boolean))];

function open(o) {
  F = { kind: 'tx', type: 'expense', paidBy: 'me', dir: 'in', date: today(), ...o };
  if (F.kind === 'tx' && (!F.acc || F.acc === F.to)) {
    let l = ''; try { l = localStorage.getItem('money-last-account') || ''; } catch { /* first one will do */ }
    const ok = [...accs].filter(([i, a]) => !a.hidden && i !== F.to);
    F.acc = (ok.find(x => x[0] === l && F.type !== 'transfer') || ok.find(x => !['credit', 'shares', 'savings'].includes(x[1].type)) || ok[0] || [''])[0];
  }
  draw(); if (!$('dlg').open) $('dlg').showModal(); $('dlg').scrollTop = 0; ($('amt') || $('form').querySelector('input'))?.focus();
}
const end = (go, extra = '') => `<p class="err" role="alert"></p><div class="end">${go ? `<button class="go">${go}</button>` : ''}${extra}<button type="button" data-do="close">Cancel</button></div>`;
const head = t => `<h2 id="dt">${esc(t)}</h2>`;

const FORMS = {
  tx() {
    const T = F.type, al = [...accs].filter(([i, a]) => !a.hidden || i === F.acc || i === F.to).map(([i, a]) => [i, `${a.name} (${money(C.bal.get(i), a.cur)})`]), c = curOf(), two = [...new Set([base(), 'USD'])].map(x => [x, x]);
    const cl = [...new Set([...(T === 'income' ? INC : CATS), ...(F.id && F.cat ? [F.cat] : [])])]; if (!cl.includes(F.cat)) F.cat = cl[0];
    let h = head(F.id ? 'Edit entry' : 'Add entry') + `<div class="seg" style="margin:0">${[['expense', 'Expense'], ['income', 'Income'], ['transfer', 'Transfer'], ['lend', 'People']].map(([k, v]) => `<button type="button" data-type="${k}" aria-pressed="${k === T || (k === 'lend' && PEOPLE.includes(T))}">${v}</button>`).join('')}</div>`;
    if (PEOPLE.includes(T)) { F.ptype = T; h += f('ptype', 'What happened?', { sel: [['lend', 'I lent money, it will come back'], ['give', 'I gave money, it won’t come back'], ['borrow', 'I borrowed money'], ['repay', 'A debt was paid back'], ['hold', 'I’m holding money for someone'], ['split', 'We split a bill'], ['adjust', 'Old balance from before']] }); }
    if (T === 'split') h += f('paidBy', 'Who paid?', { sel: [['me', 'I paid'], ['them', 'Someone else paid']] });
    if (T === 'repay') h += f('dir', 'Which way?', { sel: [['in', 'They paid me back'], ['out', 'I paid them back']] });
    if (T === 'adjust') h += '<p class="small soft">For debts from before you started using this app. No account changes, and it doesn’t count as income or spending.</p>' + f('dir', 'Which way?', { sel: [['in', 'They owe me'], ['out', 'I owe them']] });
    h += f('amt', `${T === 'split' ? 'Whole bill' : 'Amount'} (${c})`, { num: 1, ph: '0' });
    if (T === 'split' && F.paidBy === 'them') { F.cur = F.cur || base(); h += f('person', 'Who paid', { list: 'names' }) + `<div class="pair">${f('mine', `Your share (${c})`, { num: 1 })}${f('cur', 'Currency', { sel: two })}</div>`; }
    else if (T === 'split') h += f('acc', 'Paid from', { sel: al }) + f('names', 'Shared with', { ph: 'Asha, Bikash', hint: 'Separate names with commas. Leave yourself out.' }) + '<div id="shares"></div>';
    else if (T === 'transfer') {
      h += `<div class="pair">${f('acc', 'From', { sel: al })}${f('to', 'To', { sel: [['', 'Choose…'], ...al.filter(x => x[0] !== F.acc)] })}</div>`;
      const tc = accs.get(F.to)?.cur; if (tc && tc !== c) h += f('toAmt', `Amount that arrives (${tc})`, { num: 1, hint: S.rate ? 'Leave empty to use your saved dollar rate.' : 'Enter what actually landed on the card.' });
      h += `<details ${F.fee ? 'open' : ''}><summary class="soft">Add a fee</summary>${f('fee', `Fee (${c})`, { num: 1, hint: 'Counted as Bank fees.' })}</details>`;
    }
    else if (T === 'adjust') h += f('person', 'Person', { list: 'names' });
    else { if (PEOPLE.includes(T)) h += f('person', 'Person', { list: 'names' }); h += f('acc', ['income', 'borrow', 'hold'].includes(T) || (T === 'repay' && F.dir === 'in') ? 'Into' : 'From', { sel: al }); }
    if (T === 'repay') { F.dCur = F.dCur || c; if (c !== base() || F.dCur !== c) h += f('dCur', 'Currency of the debt', { sel: [...new Set([c, F.dCur, base()])].map(x => [x, x]) }); if (F.dCur !== c) h += f('dAmt', `Debt this clears (${F.dCur})`, { num: 1 }); }
    if (TOPICAL.includes(T)) h += f('topic', 'Topic', { list: 'topics', max: 40, ph: 'General', hint: 'Keeps separate matters apart, such as Bike or Dhukuti.' });
    if (['expense', 'income', 'split'].includes(T)) h += f('cat', 'Category', { sel: cl.map(x => [x, x]) });
    if (T === 'expense') {
      const o = ['Me', 'Together', ...S.family]; F.fw = F.fw || 'Me'; if (F.fw !== '+' && !o.includes(F.fw)) { F.fwo = F.fw; F.fw = '+'; }
      h += f('fw', 'Who was it for?', { sel: [...o.map(x => [x, x === 'Together' && S.together ? `Together (me and ${S.together})` : x]), ['+', 'Someone else…']] }) + (F.fw === '+' ? f('fwo', 'Their name', { list: 'names' }) : '');
    }
    if (['expense', 'split', 'give'].includes(T)) h += `<details ${F.project ? 'open' : ''}><summary class="soft">Part of a trip or project?</summary>${f('project', 'Trip or project', { list: 'subs', max: 40, ph: 'Such as Pokhara trip' })}</details>`;
    return h + `<div class="pair">${f('date', 'Date', { type: 'date' })}${f('note', 'Note', { ph: 'Optional' })}</div>` + end(F.id ? 'Save changes' : 'Add entry', F.id ? '<button type="button" data-do="copy">Copy</button><button type="button" data-do="del">Delete</button>' : '');
  },
  acc() {
    const cr = F.type === 'credit', dl = F.type === 'dollar', cs = [...new Set([base(), 'USD'])], plain = Object.entries(KINDS).filter(([k]) => k !== 'credit' && k !== 'dollar');
    if (!F.id && dl) F.cur = 'USD'; F.cur = F.cur || base();
    return head(F.id ? 'Edit account' : 'Add account') + (F.id && (cr || dl) ? '' : f('type', 'Kind', { sel: F.id ? plain : Object.entries(KINDS) }))
      + f('name', 'Name', { max: 40, ph: { cash: 'Pocket cash', bank: 'Everyday bank', wallet: 'Phone wallet', savings: 'Travel savings', shares: 'My shares', credit: 'Credit card', dollar: 'Dollar card' }[F.type], hint: 'A nickname is enough. Never enter a card number.' })
      + (F.id || dl || cs.length < 2 ? '' : f('cur', 'Currency', { sel: cs.map(x => [x, x]) }))
      + f('bal', `${cr ? 'You owe right now' : F.type === 'shares' ? 'What you paid for them' : 'Balance right now'} (${F.cur})`, { num: 1, ph: '0', hint: F.id ? 'Change this to match your real balance.' : F.type === 'shares' ? 'When you buy more, add a transfer into this account.' : '' })
      + (cr ? `<div class="pair">${f('limit', 'Credit limit', { num: 1 })}${f('due', 'Bill due on day', { num: 1, ph: '1 to 31' })}</div>` : '') + (dl ? f('limit', 'Yearly loading limit (USD)', { num: 1, hint: 'Optional. Use the limit your bank gave you.' }) : '')
      + (F.cur !== base() && !S.rate ? f('rate', `One dollar in ${base()}`, { num: 1, hint: 'Used to count this account in your totals.' }) : '')
      + end('Save account', F.id ? `<button type="button" data-do="hide">${accs.get(F.id)?.hidden ? 'Show again' : 'Hide'}</button>${txs.some(t => t.acc === F.id || t.to === F.id) ? '' : '<button type="button" data-do="delacc">Delete</button>'}` : '');
  },
  budget: () => head('Monthly budgets') + `<p class="soft">Leave a category empty for no budget. Amounts are in ${esc(base())}.</p><div class="pair">${CATS.map((c, i) => f('b' + i, c, { num: 1 })).join('')}</div>` + end('Save budgets'),
  rate: () => head('Dollar rate') + f('rate', `One dollar in ${base()}`, { num: 1, hint: 'Each new dollar entry keeps the rate from the day you add it.' }) + end('Save rate'),
  family: () => head('Family') + '<p class="soft">People you provide for. Each one gets their own report. The amount is what you had already provided before using this app, if you know it.</p>'
    + F.rows.map((r, i) => `<div class="pair">${f('n' + i, 'Name', { max: 60 })}${f('g' + i, 'Before this app', { num: 1, ph: '0' })}</div>`).join('') + '<div><button type="button" data-do="morefam">Add another</button></div>'
    + f('tog', '“Together” means you and', { list: 'names', max: 60, ph: 'Your partner’s name' }) + '<p class="small soft">Empty a name to take someone off the list. Their entries stay.</p>' + end('Save family'),
  rename: () => head('Rename ' + who) + f('to', 'New name', { max: 60, hint: 'If this name already exists, the two are joined into one person.' }) + end('Save name'),
  wipe: () => head(store.local.example ? 'Clear the example data?' : 'Erase everything?') + `<p>${store.local.example ? 'The app will be empty and ready for your own accounts.' : `This removes ${accs.size} accounts and ${txs.length} entries from this device. Without a backup, they can’t be brought back later.`}</p>` + end(store.local.example ? 'Clear it' : 'Erase everything', store.local.example ? '' : '<button type="button" data-do="backup">Save a backup first</button>'),
  restore() { const n = stateOf(F.map); return head('Open this backup?') + `<p>It has ${n.accs.size} accounts and ${n.txs.length} entries${F.saved ? `, saved on ${esc(F.saved)}` : ''}.</p>${accs.size ? `<p>It will replace the ${accs.size} accounts and ${txs.length} entries on this device now.</p>` : ''}` + end('Open backup'); },
};
function draw() { $('form').innerHTML = FORMS[F.kind](); if (F.kind === 'tx' && F.type === 'split' && F.paidBy === 'me') drawShares(); }
function drawShares() {
  const el = $('shares'); if (!el) return;
  const n = sharers(), a = parse(F.amt) || 0, cu = F.cs || (F.cs = new Map()), eq = r2(a / (n.length + 1)); F.sh = n.map(p => ({ p, amt: cu.has(p) ? cu.get(p) : String(eq) }));
  el.innerHTML = n.length ? `<div class="pair">${F.sh.map((s, i) => `<label for="s${i}">${esc(s.p)} owes<input id="s${i}" data-s="${i}" inputmode="decimal" value="${esc(s.amt)}"></label>`).join('')}</div><p id="mineis" style="margin-top:8px"></p>` : ''; mineIs();
}
function mineIs() { const e = $('mineis'); if (e) e.textContent = 'Your share: ' + money((parse(F.amt) || 0) - F.sh.reduce((s, x) => s + (parse(x.amt) || 0), 0), curOf()); }

class Say extends Error {}
const bad = m => { throw new Say(m); };
const pos = (v, m) => { const n = parse(v); return n > 0 ? n : bad(m); };
const maybe = (v, m) => { if (!String(v ?? '').trim()) return null; const n = parse(v); return n >= 0 ? n || null : bad(m); };

function build() {
  const T = F.type, them = T === 'split' && F.paidBy === 'them', noAcc = them || T === 'adjust', old = F.id && txs.find(t => t.id === F.id), cur = curOf();
  const t = { type: T, amt: pos(F.amt, 'Enter an amount above zero.'), acc: noAcc ? null : F.acc, cur, note: String(F.note || '').trim(), date: F.id || F.touched ? F.date : today(), ts: old ? old.ts : Date.now(),
    rate: cur === base() ? null : old && old.cur === cur && old.rate ? old.rate : S.rate || null };
  if (!/^\d{4}-\d\d-\d\d$/.test(t.date || '')) bad('Choose a date.');
  if (!noAcc && !accs.has(t.acc)) bad('Choose an account.');
  if (['expense', 'income', 'split'].includes(T)) { t.cat = F.cat; if (t.cat === 'Other' && !t.note) bad('Add a note, so you know later what “Other” was.'); }
  if (T === 'expense') t.fw = F.fw === '+' ? canon(F.fwo) || bad('Enter who it was for.') : F.fw || 'Me';
  if (['expense', 'split', 'give'].includes(T)) { const k = String(F.project || '').trim(); if (k) t.project = same(txs.map(x => x.project), k) || k; }
  if (TOPICAL.includes(T)) { const k = String(F.topic || '').trim() || 'General'; t.topic = same([...C.top.values()].flatMap(m => [...m.keys()]), k) || k; }
  if (T === 'adjust') { t.dir = F.dir; t.reason = F.reason || 'old'; }
  if (T === 'transfer') {
    if (!accs.has(F.to) || F.to === t.acc) bad('Choose where the money goes.'); t.to = F.to; const tc = accs.get(t.to).cur;
    if (tc === cur) t.toAmt = t.amt; else if (String(F.toAmt || '').trim()) t.toAmt = pos(F.toAmt, 'Enter the amount that arrives.'); else if (S.rate) t.toAmt = r2(tc === 'USD' ? t.amt / S.rate : t.amt * S.rate); else bad('Enter the amount that arrives.');
    t.fee = maybe(F.fee, 'Check the fee.');
  }
  if (T === 'split') {
    t.paidBy = F.paidBy;
    if (them) { t.mine = pos(F.mine, 'Enter your share.'); if (t.mine > t.amt) bad('Your share is more than the bill.'); }
    else {
      if (!sharers().length) bad('Add at least one person.');
      t.shares = F.sh.map(s => { const v = parse(s.amt); return v >= 0 ? { p: s.p, amt: v } : bad(`Check what ${s.p} owes.`); });
      if (r2(t.shares.reduce((a, s) => a + s.amt, 0)) > t.amt) bad('The shares add up to more than the bill.');
    }
  }
  if (PEOPLE.includes(T) && (T !== 'split' || them)) t.person = canon(F.person) || bad('Enter a name.');
  if (T === 'repay') { t.dir = F.dir; t.dCur = F.dCur || cur; t.dAmt = t.dCur === cur ? t.amt : pos(F.dAmt, 'Enter how much of the debt this clears.'); }
  return [t, old];
}
const close = () => { F = null; $('dlg').close(); };
const began = () => store.local.began ? {} : { began: Date.now() };

const SUBMIT = {
  async tx() {
    const [t, old] = build(); await save([['t:' + (F.id || uid()), t]], began());
    if (t.acc) try { localStorage.setItem('money-last-account', t.acc); } catch { /* only a convenience */ }
    close(); if (!old) { const p = $('pig'); p.classList.remove('drop'); p.getBoundingClientRect(); p.classList.add('drop'); } toast(old ? 'Changes saved' : 'Added');
  },
  async acc() {
    const name = String(F.name || '').trim() || bad('Give the account a name.'), o = accs.get(F.id), id = F.id || uid(); if (/\d{8,}/.test(name.replace(/[\s-]/g, ''))) bad('Use a nickname, not a card or account number.');
    let b = String(F.bal || '').trim() ? parse(F.bal) : 0; if (isNaN(b)) bad('Check the balance.'); if (F.type === 'credit') b = -b;
    const due = F.type === 'credit' ? maybe(F.due, 'Check the due day.') : null; if (due && (due > 31 || due % 1)) bad('The due day is between 1 and 31.');
    const a = { name, type: F.type, cur: F.cur, limit: maybe(F.limit, 'Check the limit.'), due, open: o ? r2((o.open || 0) + b - C.bal.get(id)) : b, hidden: !!o?.hidden, n: o?.n ?? Date.now() }, rate = maybe(F.rate, 'Check the dollar rate.');
    await save([...(store.records.get('s:base')?.v ? [] : [['s:base', base()]]), ['a:' + id, a], ...(rate ? [['s:rate', rate]] : [])], began());
    close(); toast('Account saved'); navigator.storage?.persist?.().catch(() => {});
  },
  async budget() { await save([['s:budgets', CATS.map((c, i) => ({ c, a: maybe(F['b' + i], `Check the budget for ${c}.`) })).filter(x => x.a)]]); close(); toast('Budgets saved'); },
  async rate() { await save([['s:rate', pos(F.rate, 'Enter how much one dollar costs.')]]); close(); toast('Rate saved'); },
  async family() {
    const ch = new Map(), list = [], before = {};
    F.rows.forEach((was, i) => { const n = String(F['n' + i] || '').trim().replace(/\s+/g, ' '); if (!n) return; if (['me', 'together'].includes(n.toLowerCase())) bad(`“${n}” is already a choice of its own.`); if (same(list, n)) bad(`${n} is on the list twice.`); list.push(n); const g = maybe(F['g' + i], `Check the amount for ${n}.`); if (g) before[n] = g; });
    /* Renaming someone here also renames them in every entry. */
    let st = D; F.rows.forEach((was, i) => { const n = String(F['n' + i] || '').trim().replace(/\s+/g, ' '); if (was && n && was !== n) { for (const [k, v] of renamePerson(st, was, n)) if (k[0] === 't') ch.set(k, v); st = { ...st, txs: st.txs.map(t => ch.has('t:' + t.id) ? { ...ch.get('t:' + t.id), id: t.id } : t) }; } });
    const tog = String(F.tog || '').trim(), hit = F.rows.indexOf(tog); ch.set('s:family', list); ch.set('s:before', before); ch.set('s:together', tog ? (hit >= 0 && list[hit]) || same(list, tog) || tog : null);
    await save([...ch]); close(); toast('Family saved');
  },
  async rename() { const to = canon(F.to) || bad('Enter a name.'); if (to === who && String(F.to).trim() === who) return close(); const n = to === who ? String(F.to).trim() : to, ch = renamePerson(D, who, n); who = n; await save(ch); close(); toast('Name changed'); },
  async wipe() { const R = new Map(store.records), L = { ...store.local }, ex = L.example; await store.replaceAll(new Map(), {}); who = null; rebuild(); close(); location.hash = '#home'; toast(ex ? 'Ready for your own accounts' : 'Everything erased', ex ? null : undo(async () => { await store.replaceAll(R, L); rebuild(); })); },
  async restore() { const R = new Map(store.records), L = { ...store.local }; await store.replaceAll(F.map, { began: Date.now(), backedUp: Math.max(Date.now(), ...[...F.map.values()].map(r => r.u)) }); who = null; rebuild(); close(); location.hash = '#home'; toast('Backup opened', undo(async () => { await store.replaceAll(R, L); rebuild(); })); navigator.storage?.persist?.().catch(() => {}); },
};
async function submit() {
  if (busy || !F) return; busy = true;
  try { await SUBMIT[F.kind](); } catch (e) { const p = document.querySelector('#form .err'); if (!(e instanceof Say)) console.error(e); if (p) { p.textContent = e instanceof Say ? e.message : why(e); p.scrollIntoView({ block: 'nearest' }); } } finally { busy = false; }
}

/* ---------- Files ---------- */
async function give(name, text, type) {
  const file = new File([text], name, { type });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
async function backup() {
  const at = Math.max(Date.now(), ...[...store.records.values()].map(r => r.u)), text = backupText(store.records);
  if (inPreview) return navigator.clipboard.writeText(text).then(() => toast('Backup copied'), () => toast('Copying was blocked here.'));
  if (await give(`money-manager-${today()}.json`, text, 'application/json')) { await save([], { backedUp: at }); toast('Backup saved. Keep a copy off this device.'); }
}
$('file').addEventListener('change', async () => {
  const file = $('file').files[0]; $('file').value = ''; if (!file) return;
  try { const text = await file.text(), map = readBackup(text), at = new Date(JSON.parse(text).saved); open({ kind: 'restore', map, saved: isNaN(at) ? '' : day(iso(at)) }); } catch (e) { toast(e.message); }
});

/* ---------- Taps ---------- */
const DO = {
  close, backup, more() { shown += 40; renderList(); }, restore: () => $('file').click(), csv: () => give(`money-entries-${today()}.csv`, csvText(D), 'text/csv'),
  async example() { await store.replaceAll(example(), { example: true, began: Date.now() }); rebuild(); scrollTo(0, 0); },
  addacc: () => open({ kind: 'acc', type: 'bank' }), rate: () => open({ kind: 'rate', rate: S.rate ?? '' }), wipe: () => open({ kind: 'wipe' }), rename: () => open({ kind: 'rename', to: who }),
  budget: () => open({ kind: 'budget', ...Object.fromEntries(CATS.map((c, i) => ['b' + i, S.budgets.find(x => x.c === c)?.a ?? ''])) }),
  family() { const rows = S.family.length ? [...S.family] : ['', '']; open({ kind: 'family', rows, tog: S.together || '', ...Object.fromEntries(rows.flatMap((n, i) => [['n' + i, n], ['g' + i, S.before[n] ?? '']])) }); },
  morefam() { F.rows.push(''); draw(); $('n' + (F.rows.length - 1)).focus(); },
  copy() { const o = { ...F }; for (const k of ['id', 'ts', 'rate', 'touched']) delete o[k]; o.date = today(); open(o); toast('Copied. Change what you need, then add it.'); },
  async del() { const { id, ...t } = txs.find(x => x.id === F.id); await save([['t:' + id, null]]); close(); toast('Entry deleted', undo(() => save([['t:' + id, t]]))); },
  async hide() { await save([['a:' + F.id, { ...accs.get(F.id), hidden: !accs.get(F.id).hidden }]]); close(); },
  async delacc() { const id = F.id, a = accs.get(id); await save([['a:' + id, null]]); close(); toast('Account deleted', undo(() => save([['a:' + id, a]]))); },
};
function newEntry(d) {
  const o = { type: d.new };
  if (d.to) { o.to = d.to; const a = accs.get(d.to), v = C.bal.get(d.to); if (a.type === 'credit' && v < 0) o.amt = String(-v); }
  if (d.t) {
    const v = +d.v; Object.assign(o, { person: who, topic: d.t, dCur: d.c, dir: v > 0 ? 'in' : 'out', dAmt: String(Math.abs(v)) });
    /* Start from the account this matter last used, or the fullest one that fits. */
    const fits = ([, a]) => !a.hidden && a.cur === d.c && !['credit', 'shares'].includes(a.type), lt = txs.find(t => t.acc && topicOf(t) === d.t && (t.person === who || (t.shares || []).some(s => s.p === who)) && accs.has(t.acc) && fits([0, accs.get(t.acc)]));
    const id = lt?.acc || [...accs].filter(fits).sort((x, y) => C.bal.get(y[0]) - C.bal.get(x[0]))[0]?.[0]; if (id) { o.acc = id; o.amt = o.dAmt; }
  }
  open(o);
}
document.addEventListener('click', async ev => {
  const b = ev.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
  try {
    if (d.do) await DO[d.do]();
    else if (d.new) newEntry(d);
    else if (d.rep) { rep = d.rep; renderReports(); }
    else if (d.type) { F.type = d.type; draw(); $('amt').focus(); }
    else if (d.edit) { const t = txs.find(x => x.id === d.edit); open({ ...Object.fromEntries(Object.entries(t).filter(x => x[1] !== null)), names: (t.shares || []).map(s => s.p).join(', '), cs: new Map((t.shares || []).map(s => [s.p, String(s.amt)])) }); }
    else if (d.person) { who = d.person; renderPerson(); location.hash = '#person'; }
    else if (d.shut !== undefined) { const id = uid(), v = +d.v; await save([['t:' + id, { type: 'adjust', amt: Math.abs(v), acc: null, cur: d.c, person: who, topic: d.t, dir: v > 0 ? 'out' : 'in', reason: 'close', note: '', date: today(), ts: Date.now(), rate: d.c === base() ? null : S.rate || null }]]); toast('Closed. No account changed.', undo(() => save([['t:' + id, null]]))); }
    else if (d.kind) { S.base = null; open({ kind: 'acc', type: d.kind }); }
    else if (d.see) { $('fa').value = d.see; $('q').value = ''; $('ft').value = ''; $('fm').value = ''; document.querySelector('[data-v=entries] details').open = true; renderList(); location.hash = '#entries'; }
    else if (d.acc) { const a = accs.get(d.acc), v = C.bal.get(d.acc); open({ kind: 'acc', id: d.acc, ...a, bal: String(a.type === 'credit' ? r2(-v) : v) }); }
    else if (d.openMonth) { month = d.openMonth; rep = 'm'; renderReports(); }
    else if (d.m) { month = addM(month, +d.m); renderReports(); }
    else if (d.w) { if (wspan === 'y') year += +d.w; else month = addM(month, +d.w); renderReports(); }
    else if (d.y) { year += +d.y; renderReports(); }
  } catch (e) { console.error(e); toast(why(e)); }
});
$('form').addEventListener('submit', e => { e.preventDefault(); submit(); });
$('form').addEventListener('input', e => {
  const el = e.target, k = el.dataset.k; if (!F) return;
  if (el.dataset.s != null) { const s = F.sh[el.dataset.s]; s.amt = el.value; F.cs.set(s.p, el.value); mineIs(); }
  else if (k) { F[k] = el.value; if (k === 'date') F.touched = 1; if (F.type === 'split' && (k === 'amt' || k === 'names')) { if (k === 'amt') F.cs = new Map(); drawShares(); } }
});
$('form').addEventListener('change', e => { const el = e.target; if (F && el.tagName === 'SELECT') { F[el.id] = el.value; if (el.id === 'ptype') F.type = el.value; if (F.kind === 'acc' && el.id === 'type' && !F.id) F.cur = null; draw(); $(el.id)?.focus(); } });
$('dlg').addEventListener('close', () => { F = null; });
$('rw').addEventListener('change', renderReports); $('wspan').addEventListener('change', () => { wspan = $('wspan').value; renderReports(); });
for (const i of ['q', 'ft', 'fa', 'fm']) $(i).addEventListener('input', () => { shown = 40; renderList(); });
$('base0').addEventListener('change', rebuild);

/* ---------- Start ---------- */
const VIEWS = ['home', 'people', 'person', 'entries', 'reports', 'options'];
function go() {
  let h = location.hash.slice(1); if (h === 'add') { history.replaceState(null, '', '#home'); h = 'home'; if (accs.size) open({}); }
  const v = VIEWS.includes(h) ? h : 'home', tab = v === 'person' ? 'people' : v;
  all('[data-v]').forEach(e => { e.hidden = e.dataset.v !== v; });
  all('.tabs a, #gear').forEach(a => a.hash === '#' + tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (v === 'person') renderPerson(); scrollTo(0, 0);
}
$('ft').innerHTML = '<option value="">All types</option>' + Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
$('base0').innerHTML = CURS.map(c => `<option ${c === guess ? 'selected' : ''}>${c}</option>`).join('');
$('kinds').innerHTML = Object.entries(KINDS).map(([k, v]) => `<button data-kind="${k}">${esc(v)}</button>`).join('');
const refresh = async () => { await store.load(); rebuild(); };
await store.load(); rebuild(); $('main').hidden = false; go();
addEventListener('hashchange', go);
store.onOtherTab(() => { if (F) $('dlg').addEventListener('close', refresh, { once: true }); else refresh(); });
/* A phone can keep the app open for days, so recount "today" when it comes back. */
let seen = today(); document.addEventListener('visibilitychange', () => { if (!document.hidden && !F && seen !== today()) { seen = today(); rebuild(); } });

if (!inPreview && 'serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller; let asked = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && asked) location.reload(); });
  navigator.serviceWorker.register('../sw.js', { updateViaCache: 'none' }).then(reg => {
    const offer = w => { if (w && navigator.serviceWorker.controller) toast('A new version is ready.', () => { asked = true; w.postMessage('go'); }, 'Update'); };
    offer(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed') offer(reg.waiting); }); });
  }).catch(e => console.warn('Offline mode is off:', e.message));
}
