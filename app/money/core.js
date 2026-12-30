/* Money rules: no screen, no storage. Everything here can be tested on its own. */

export const TYPES = {
  expense: 'Expense', income: 'Income', transfer: 'Transfer', split: 'Shared bill', lend: 'Lent',
  borrow: 'Borrowed', repay: 'Repayment', adjust: 'Old balance', give: 'Given', hold: 'Held for someone',
};
export const KINDS = {
  cash: 'Cash', bank: 'Bank or debit card', wallet: 'Digital wallet', savings: 'Savings',
  shares: 'Shares, at the price you paid', credit: 'Credit card', dollar: 'Dollar card',
};
export const CATS = ['Food', 'Groceries', 'Transport', 'Stay', 'Home and bills', 'Health', 'Education', 'Pocket money',
  'Shopping', 'Gifts and festivals', 'Phone and subscriptions', 'Insurance', 'Fun', 'Bank fees', 'Other'];
export const INC = ['Salary', 'Freelance', 'Business', 'Interest', 'Dividends and share profit', 'Gift', 'Refund', 'Other income'];
export const CURS = ['NPR', 'INR', 'USD', 'EUR', 'GBP', 'AUD', 'CAD', 'JPY', 'AED', 'QAR', 'SGD', 'MYR', 'KRW'];

export const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const pad = n => String(n).padStart(2, '0');
export const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const today = () => iso(new Date());
export const dt = s => { const [a, b, c] = s.split('-'); return new Date(+a, b - 1, +c || 1); };
export const addM = (m, n) => { const d = dt(m); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); };
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const plus = (m, k, v) => m.set(k, r2((m.get(k) || 0) + v));

/* Reads "1,20,000.50". Returns NaN for anything that isn't a plain number. */
export const parse = v => {
  const s = String(v ?? '').replace(/[,\s]/g, '');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? r2(+s) : NaN;
};
export const fmt = (n, c) => {
  const a = Math.abs(r2(n)), s = { NPR: 'Rs ', INR: '₹', USD: '$', EUR: '€', GBP: '£' }[c] || c + ' ';
  return (r2(n) < 0 ? '−' : '') + s + a.toLocaleString(c === 'NPR' || c === 'INR' ? 'en-IN' : 'en-US',
    { minimumFractionDigits: a % 1 ? 2 : 0, maximumFractionDigits: 2 });
};

/* Records are kept as key → {k, v, u}: "a:" accounts, "t:" entries, "s:" settings.
   v is null once deleted and u is the time of the last change, which is what syncing needs later. */
export function stateOf(records) {
  const S = { base: null, rate: null, family: [], together: null, before: {}, budgets: [] }, accs = new Map(), txs = [];
  for (const { k, v } of records.values()) {
    if (v == null) continue;
    const id = k.slice(2);
    if (k[0] === 'a') accs.set(id, v);
    else if (k[0] === 't') txs.push({ ...v, id });
    else if (k[0] === 's') S[id] = v;
  }
  txs.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.ts - a.ts);
  return { S, accs: new Map([...accs].sort((a, b) => (a[1].n || 0) - (b[1].n || 0))), txs };
}

/* To the main currency. An entry's own saved rate wins over today's rate. */
export const toBase = (S, n, cur, rate) => {
  if (!n || cur === S.base) return n || 0;
  const r = rate || S.rate;
  return r ? n * r : 0;
};

/* What one entry does to accounts, to people (+ they owe you, − you owe them) and to the month. */
export function effect(t) {
  const e = { acc: [], ppl: [], inn: 0, out: 0, given: 0, cat: t.cat || 'Other' }, a = t.amt;
  switch (t.type) {
    case 'income': e.acc.push([t.acc, a]); e.inn = a; break;
    case 'expense': e.acc.push([t.acc, -a]); e.out = a; break;
    case 'transfer': e.acc.push([t.acc, r2(-a - (t.fee || 0))], [t.to, t.toAmt]); e.out = t.fee || 0; e.cat = 'Bank fees'; break;
    case 'split':
      if (t.paidBy === 'them') { e.ppl.push([t.person, t.cur, -t.mine]); e.out = t.mine; }
      else {
        let o = 0;
        e.acc.push([t.acc, -a]);
        for (const s of t.shares || []) { e.ppl.push([s.p, t.cur, s.amt]); o += s.amt; }
        e.out = r2(a - o);
      }
      break;
    case 'lend': e.acc.push([t.acc, -a]); e.ppl.push([t.person, t.cur, a]); break;
    case 'borrow': case 'hold': e.acc.push([t.acc, a]); e.ppl.push([t.person, t.cur, -a]); break;
    case 'repay': { const s = t.dir === 'out' ? -1 : 1; e.acc.push([t.acc, s * a]); e.ppl.push([t.person, t.dCur, -s * t.dAmt]); break; }
    case 'give': e.acc.push([t.acc, -a]); e.given = a; break;
    case 'adjust': e.ppl.push([t.person, t.cur, t.dir === 'out' ? -a : a]); break;
  }
  return e;
}

export const topicOf = t => t.topic || 'General';
const hkey = (p, t) => JSON.stringify([p, t]);

export function compute({ S, accs, txs }) {
  const bal = new Map(), top = new Map(), held = new Set(), mon = new Map(), load = new Map(), yr = today().slice(0, 4);
  const B = (n, c, r) => toBase(S, n, c, r);
  for (const [id, a] of accs) bal.set(id, a.open || 0);
  for (const t of txs) {
    const e = effect(t), k = t.date.slice(0, 7);
    if (t.type === 'hold') held.add(hkey(t.person, topicOf(t)));
    for (const [i, d] of e.acc) plus(bal, i, d);
    for (const [p, c, d] of e.ppl) {
      if (!top.has(p)) top.set(p, new Map());
      const g = top.get(p), q = topicOf(t);
      if (!g.has(q)) g.set(q, new Map());
      plus(g.get(q), c, d);
    }
    if (!mon.has(k)) mon.set(k, { inn: 0, out: 0, given: 0, cats: new Map() });
    const m = mon.get(k), o = B(e.out, t.cur, t.rate);
    m.inn += B(e.inn, t.cur, t.rate); m.out += o; m.given += B(e.given, t.cur, t.rate);
    if (o) plus(m.cats, e.cat, o);
    if (t.type === 'transfer' && t.date.startsWith(yr)) plus(load, t.to, t.toAmt);
  }
  /* Where you stand: cards you owe on count as debt, shares stay apart from money you can spend. */
  const now = { inAcc: 0, shares: 0, cards: 0, owed: 0, owe: 0, held: 0 };
  for (const [id, a] of accs) {
    const v = B(bal.get(id), a.cur);
    if (a.type === 'shares') now.shares += v;
    else if (a.type === 'credit' && v < 0) now.cards -= v;
    else now.inAcc += v;
  }
  const isHeld = (p, q) => held.has(hkey(p, q));
  for (const [p, g] of top) for (const [q, m] of g) for (const [c, v] of m) {
    const b = B(v, c);
    if (b > 0) now.owed += b; else if (isHeld(p, q)) now.held -= b; else now.owe -= b;
  }
  for (const k in now) now[k] = r2(now[k]);
  now.yours = r2(now.inAcc - now.cards - now.owe - now.held);
  now.worth = r2(now.yours + now.owed + now.shares);
  const missing = !S.rate && ([...accs.values()].some(a => a.cur !== S.base) || txs.some(t => t.cur !== S.base && !t.rate));
  return { bal, top, isHeld, mon, load, now, missing };
}

/* What an entry spent or gave, in the main currency, and who it was for. */
export const spend = (S, t) => {
  const e = effect(t);
  return { v: toBase(S, e.out, t.cur, t.rate), g: toBase(S, e.given, t.cur, t.rate), cat: e.cat, fw: t.type === 'expense' ? t.fw || 'Me' : 'Me' };
};

/* Follows every rupee in a period. Both sides always add up to the same total:
   came in  = income, borrowed, held for others, or taken out of accounts
   went to  = spending, giving, lending, paying back debts, or added to accounts */
export function whereItWent({ S, accs, txs }, inPeriod) {
  const income = new Map(), me = new Map(), together = new Map(), family = new Map(), others = new Map();
  const d = { everyday: 0, savings: 0, shares: 0, cards: 0, lent: 0, owe: 0, held: 0 }, run = new Map(), held = new Set();
  for (const t of txs) if (t.type === 'hold') held.add(hkey(t.person, topicOf(t)));
  const into = (map, who, cat, v) => { if (!map.has(who)) map.set(who, new Map()); plus(map.get(who), cat, v); };
  for (const t of [...txs].reverse()) {
    const e = effect(t), on = inPeriod(t.date), val = n => toBase(S, n, t.cur, t.rate);
    for (const [p, c, x] of e.ppl) {
      const h = hkey(p, topicOf(t)), k = h + c, was = run.get(k) || 0, is = r2(was + x);
      run.set(k, is);
      if (!on || t.type === 'adjust' || !x) continue;
      /* A repayment in another currency is valued at what really left or reached the account. */
      const each = (t.type === 'repay' ? val(t.amt) : val(Math.abs(x))) / Math.abs(x);
      const asset = Math.max(0, is) - Math.max(0, was), debt = Math.max(0, -is) - Math.max(0, -was);
      d.lent += asset * each;
      d[held.has(h) ? 'held' : 'owe'] += debt * each;
    }
    if (!on) continue;
    const kind = i => ({ savings: 'savings', shares: 'shares', credit: 'cards' })[accs.get(i)?.type] || 'everyday';
    if (t.type === 'transfer') { d[kind(t.acc)] -= val(t.amt + (t.fee || 0)); d[kind(t.to)] += val(t.amt); }
    else for (const [i, x] of e.acc) d[kind(i)] += val(x);
    if (e.inn) plus(income, t.cat || 'Other income', val(e.inn));
    if (e.out) {
      const v = val(e.out), w = t.type === 'expense' ? t.fw || 'Me' : 'Me';
      if (w === 'Me') plus(me, e.cat, v); else if (w === 'Together') plus(together, e.cat, v);
      else into(S.family.includes(w) ? family : others, w, e.cat, v);
    }
    if (e.given) into(S.family.includes(t.person) ? family : others, t.person, 'Money given', val(e.given));
  }
  const sum = m => [...m.values()].reduce((a, v) => a + v, 0);
  const people = m => new Map([...m].map(([p, c]) => [p, sum(c)]));
  const inn = [], out = [], flow = (v, up, down, kept) => { v = r2(v); if (v > 0) out.push({ n: up, v, kept }); else if (v < 0) inn.push({ n: down, v: -v }); };
  if (sum(income)) inn.push({ n: 'Income', v: sum(income), parts: income });
  if (sum(me)) out.push({ n: 'Your own living', v: sum(me), parts: me });
  if (sum(together)) out.push({ n: S.together ? `Together with ${S.together}` : 'Together', v: sum(together), parts: together });
  if (family.size) out.push({ n: 'Family', v: sum(people(family)), parts: people(family) });
  if (others.size) out.push({ n: 'Other people', v: sum(people(others)), parts: people(others) });
  flow(d.savings, 'Added to savings', 'Taken from savings', 1);
  flow(d.shares, 'Put into shares', 'Taken out of shares', 1);
  flow(d.everyday, 'Left in your accounts', 'Taken from your accounts', 1);
  flow(d.lent, 'Lent, still to come back', 'Lent money that came back', 1);
  flow(-d.owe, 'Paid back what you owed', 'Borrowed', 1);
  flow(d.cards, 'Paid off credit cards', 'Put on credit cards', 1);
  flow(-d.held, 'Passed on to its owner', 'Held for others');
  const inc = r2(sum(income)), used = r2(sum(me) + sum(together) + sum(people(family)) + sum(people(others)));
  const by = (a, b) => b.v - a.v;
  return { inn: inn.sort(by), out: out.sort(by), total: r2(out.reduce((a, x) => a + x.v, 0)), totalIn: r2(inn.reduce((a, x) => a + x.v, 0)), income: inc, used, kept: r2(inc - used), d };
}

/* What you've provided to each family member in a year. */
export function familyReport({ S, txs }, year) {
  const R = new Map(S.family.map(p => [p, { parts: new Map(), total: 0, together: 0 }]));
  for (const t of txs) {
    if (!t.date.startsWith(year + '-')) continue;
    const x = spend(S, t), p = R.get(t.type === 'give' ? t.person : x.fw);
    if (p) { const v = x.v + x.g; if (v) { plus(p.parts, t.type === 'give' ? 'Money given' : x.cat, v); p.total += v; } }
    if (x.fw === 'Together' && R.has(S.together)) R.get(S.together).together += x.v;
  }
  return R;
}

export function tripReport({ S, txs }) {
  const R = new Map();
  for (const t of txs) {
    if (!t.project) continue;
    if (!R.has(t.project)) R.set(t.project, { parts: new Map(), total: 0, from: t.date, to: t.date });
    const p = R.get(t.project), x = spend(S, t);
    plus(p.parts, t.type === 'give' ? 'Money given' : x.cat, x.v + x.g);
    p.total += x.v + x.g;
    if (t.date < p.from) p.from = t.date;
    if (t.date > p.to) p.to = t.date;
  }
  return [...R].sort((a, b) => a[1].to < b[1].to ? 1 : -1);
}

/* Changes needed to rename a person everywhere, or to merge them into someone who already exists. */
export function renamePerson({ S, txs }, from, to) {
  const out = [], swap = x => x === from ? to : x;
  for (const { id, ...t } of txs) {
    const n = { ...t, person: swap(t.person), fw: swap(t.fw), shares: t.shares ? t.shares.map(s => ({ ...s, p: swap(s.p) })) : t.shares };
    if (JSON.stringify(n) !== JSON.stringify(t)) out.push(['t:' + id, n]);
  }
  if (S.family.includes(from)) out.push(['s:family', [...new Set(S.family.map(swap))]]);
  if (S.together === from) out.push(['s:together', to]);
  if (S.before[from]) { const b = { ...S.before }; b[to] = r2((b[to] || 0) + b[from]); delete b[from]; out.push(['s:before', b]); }
  return out;
}

export const backupText = records => JSON.stringify({ app: 'money-manager', v: 1, saved: new Date().toISOString(), records: [...records.values()] });

/* Reads a backup file as plain data and refuses it whole if any part looks wrong. */
export function readBackup(text) {
  const no = () => { throw new Error('That isn’t a complete Money manager backup, so nothing was changed.'); };
  let j; try { j = JSON.parse(text); } catch { no(); }
  if (j?.app !== 'money-manager' || j.v !== 1 || !Array.isArray(j.records)) no();
  const R = new Map(), num = x => typeof x === 'number' && Number.isFinite(x), str = x => typeof x === 'string' && x.length <= 300;
  const name = x => str(x) && x.length > 0, opt = (x, f) => x == null || f(x), date = x => str(x) && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(x), cur = x => str(x) && /^[A-Z]{3}$/.test(x);
  for (const r of j.records) {
    if (!r || !str(r.k) || !/^[ats]:[\w-]{1,60}$/.test(r.k) || !num(r.u)) no();
    const v = r.v, kind = r.k[0];
    if (v !== null && kind === 'a' && !(KINDS[v?.type] && name(v.name) && num(v.open) && cur(v.cur) && opt(v.limit, num) && opt(v.due, num))) no();
    if (v !== null && kind === 't') {
      const okP = ['lend', 'borrow', 'repay', 'give', 'hold', 'adjust'].includes(v?.type) || (v?.type === 'split' && v.paidBy === 'them') ? name(v.person) : true;
      if (!(TYPES[v?.type] && date(v.date) && num(v.amt) && v.amt > 0 && num(v.ts) && cur(v.cur) && okP && opt(v.rate, num) && opt(v.fee, num)
        && ['note', 'cat', 'fw', 'project', 'topic', 'person', 'acc', 'to'].every(k => opt(v[k], str))
        && (v.type !== 'transfer' || (num(v.toAmt) && name(v.to))) && (v.type !== 'repay' || (num(v.dAmt) && cur(v.dCur)))
        && (v.type !== 'split' || (v.paidBy === 'them' ? num(v.mine) : Array.isArray(v.shares) && v.shares.every(s => s && name(s.p) && num(s.amt)))))) no();
    }
    if (v !== null && kind === 's') {
      const ok = { 's:base': cur, 's:rate': num, 's:together': str, 's:family': x => Array.isArray(x) && x.every(name),
        's:budgets': x => Array.isArray(x) && x.every(b => b && name(b.c) && num(b.a)),
        's:before': x => x && typeof x === 'object' && !Array.isArray(x) && Object.values(x).every(num) }[r.k];
      if (!ok || !ok(v)) no();
    }
    R.set(r.k, { k: r.k, v, u: r.u });
  }
  const { S, accs, txs } = stateOf(R);
  if (accs.size && !S.base) no();
  for (const t of txs) {
    const acc = t.type !== 'adjust' && !(t.type === 'split' && t.paidBy === 'them');
    if ((acc && !accs.has(t.acc)) || (t.type === 'transfer' && !accs.has(t.to))) no();
  }
  return R;
}

export function csvText({ accs, txs }) {
  const q = v => { v = v == null ? '' : v; if (typeof v === 'string' && /^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + String(v).replace(/"/g, '""') + '"'; };
  const acc = i => i ? accs.get(i)?.name || 'Removed account' : '';
  const head = ['Date', 'Type', 'Amount', 'Currency', 'Account', 'To account', 'Amount received', 'Fee', 'Category', 'Who was it for', 'Person', 'Topic', 'Direction', 'Your share', 'Trip or project', 'Note'];
  return '\ufeff' + [head, ...txs.map(t => [t.date, TYPES[t.type], t.amt, t.cur, acc(t.acc), acc(t.to), t.toAmt, t.fee, t.cat, t.type === 'expense' ? t.fw || 'Me' : '',
    t.person || (t.shares || []).map(s => `${s.p} ${s.amt}`).join('; '), t.topic, t.type === 'repay' ? (t.dir === 'out' ? 'You paid them' : 'They paid you') : t.type === 'adjust' ? (t.dir === 'out' ? 'You owe more' : 'They owe more') : '',
    t.type === 'split' ? effect(t).out : '', t.project, t.note])].map(r => r.map(q).join(',')).join('\r\n');
}
