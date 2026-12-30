import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../app/money/core.js';
import { example } from '../app/money/example.js';

const rec = o => new Map(Object.entries(o).map(([k, v], i) => [k, { k, v, u: i + 1 }]));
const base = { 's:base': 'NPR', 's:rate': 150, 's:family': ['Mum', 'Dad', 'Partner'], 's:together': 'Partner',
  'a:b': { name: 'Bank', type: 'bank', cur: 'NPR', open: 100000, n: 1 }, 'a:c': { name: 'Card', type: 'credit', cur: 'NPR', open: 0, n: 2 },
  'a:d': { name: 'Dollar', type: 'dollar', cur: 'USD', open: 0, n: 3 }, 'a:s': { name: 'Save', type: 'savings', cur: 'NPR', open: 0, n: 4 }, 'a:x': { name: 'Shares', type: 'shares', cur: 'NPR', open: 0, n: 5 } };
let i = 0;
const e = (type, amt, o = {}) => ['t:e' + ++i, { type, amt, acc: 'b', cur: 'NPR', date: '2027-01-05', ts: i, note: '', ...o }];
const run = (...es) => { const st = C.stateOf(rec({ ...base, ...Object.fromEntries(es) })); return { st, c: C.compute(st), w: C.whereItWent(st, () => true) }; };

test('rent held for Mum is never income and Really yours takes it off', () => {
  const { c, w } = run(e('hold', 52000, { person: 'Mum', topic: 'Rent' }));
  assert.equal(c.now.inAcc, 152000); assert.equal(c.now.held, 52000); assert.equal(c.now.yours, 100000); assert.equal(w.income, 0);
});
test('passing it on clears it', () => {
  const { c, w } = run(e('hold', 52000, { person: 'Mum', topic: 'Rent' }), e('repay', 52000, { person: 'Mum', topic: 'Rent', dir: 'out', dCur: 'NPR', dAmt: 52000 }));
  assert.equal(c.now.held, 0); assert.equal(c.now.inAcc, 100000); assert.equal(w.total, 0);
});
test('card debt, shares, loans and debts each land in the right place', () => {
  const { c } = run(e('expense', 3000, { acc: 'c', cat: 'Food' }), e('transfer', 20000, { to: 'x', toAmt: 20000 }), e('lend', 5000, { person: 'A' }), e('borrow', 7000, { person: 'B' }));
  assert.deepEqual(c.now, { inAcc: 82000, shares: 20000, cards: 3000, owed: 5000, owe: 7000, held: 0, yours: 72000, worth: 97000 });
});
test('closing an old balance moves no money', () => {
  const { c, w } = run(e('adjust', 9000, { acc: null, person: 'A', dir: 'out' }), e('adjust', 9000, { acc: null, person: 'A', dir: 'in', reason: 'close' }));
  assert.equal(c.now.inAcc, 100000); assert.equal(c.now.owe, 0); assert.equal(w.total, 0);
});
test('given is apart from spending; fees are bank fees; together is apart from family', () => {
  const { c, w, st } = run(e('give', 1000, { person: 'Dad' }), e('transfer', 500, { to: 's', toAmt: 500, fee: 10 }), e('expense', 700, { cat: 'Food', fw: 'Together' }), e('expense', 300, { cat: 'Health', fw: 'Mum' }));
  const m = c.mon.get('2027-01'); assert.equal(m.given, 1000); assert.equal(m.out, 1010); assert.equal(m.cats.get('Bank fees'), 10);
  const F = C.familyReport(st, 2027); assert.equal(F.get('Dad').total, 1000); assert.equal(F.get('Mum').total, 300); assert.equal(F.get('Partner').total, 0); assert.equal(F.get('Partner').together, 700);
  assert.equal(w.used, 2010); assert.equal(w.totalIn, w.total);
});
test('a debt that flips from owed to owing splits correctly', () => {
  const { w, c } = run(e('lend', 1000, { person: 'A' }), e('repay', 1500, { person: 'A', dir: 'in', dCur: 'NPR', dAmt: 1500 }));
  assert.equal(c.now.owe, 500); assert.equal(w.d.lent, 0); assert.equal(w.d.owe, 500);
});
test('both sides of Where it went agree for 300 random histories', () => {
  let s = 7; const rnd = n => (s = (s * 48271) % 2147483647) % n, pick = a => a[rnd(a.length)];
  for (let k = 0; k < 300; k++) {
    const es = [];
    for (let j = 0; j < 40; j++) {
      const type = pick(Object.keys(C.TYPES)), acc = pick(['b', 'c', 'd', 's', 'x']), cur = acc === 'd' ? 'USD' : 'NPR', amt = (rnd(900000) + 1) / 100, person = pick(['Mum', 'A', 'B']), dir = pick(['in', 'out']);
      const o = { acc, cur, person, dir, topic: pick(['General', 'Rent']), cat: 'Food', fw: pick(['Me', 'Together', 'Mum', 'Zed']), rate: cur === 'USD' ? 140 + rnd(20) : null, date: '2027-0' + (1 + rnd(3)) + '-1' + rnd(10) };
      if (type === 'transfer') { o.to = pick(['b', 'c', 'd', 's', 'x'].filter(x => x !== acc)); o.toAmt = (rnd(90000) + 1) / 100; o.fee = rnd(50); }
      if (type === 'repay') { o.dCur = pick(['NPR', 'USD']); o.dAmt = o.dCur === cur ? amt : (rnd(90000) + 1) / 100; }
      if (type === 'split') { o.paidBy = pick(['me', 'them']); o.mine = C.r2(amt / 3); o.shares = [{ p: 'A', amt: C.r2(amt / 3) }, { p: 'B', amt: C.r2(amt / 4) }]; }
      if (type === 'adjust') o.acc = null;
      es.push(e(type, amt, o));
    }
    const st = C.stateOf(rec({ ...base, ...Object.fromEntries(es) }));
    for (const f of [() => true, d => d.startsWith('2027-02')]) { const w = C.whereItWent(st, f); assert.ok(Math.abs(w.total - w.totalIn) < 0.2, `${w.total} vs ${w.totalIn}`); }
  }
});
test('backup comes back identical, and damaged files are refused whole', () => {
  const R = example(), t = C.backupText(R); assert.deepEqual([...C.readBackup(t)], [...R]);
  const j = JSON.parse(t); const bad = f => { const x = structuredClone(j); f(x); assert.throws(() => C.readBackup(JSON.stringify(x))); };
  bad(x => { x.app = 'other'; }); bad(x => { x.records.find(r => r.k[0] === 't').v.amt = '5'; }); bad(x => { x.records = x.records.filter(r => r.k !== 'a:main'); });
  bad(x => { x.records.push({ k: 's:evil', v: 1, u: 1 }); }); bad(x => { x.records.push({ k: 'a:"><img>', v: null, u: 1 }); }); assert.throws(() => C.readBackup('hello'));
});
test('renaming follows a person everywhere', () => {
  const R = example(), st = C.stateOf(R); for (const [k, v] of C.renamePerson(st, 'Mum', 'Mother')) R.set(k, { k, v, u: 9e9 });
  const s2 = C.stateOf(R); assert.ok(!JSON.stringify([...R.values()].filter(r => r.k[0] === 't' || r.k[0] === 's')).includes('"Mum"')); assert.equal(s2.S.before.Mother, 36500);
  assert.deepEqual(C.compute(s2).now, C.compute(st).now);
});
test('amounts read and print the Nepali way', () => {
  assert.equal(C.parse('1,20,000.50'), 120000.5); assert.ok(Number.isNaN(C.parse('12abc'))); assert.equal(C.fmt(120000.5, 'NPR'), 'Rs 1,20,000.50'); assert.equal(C.fmt(-5, 'USD'), '−$5');
});
test('CSV disarms formulas', () => {
  const { st } = run(e('expense', 5, { note: '=HYPERLINK("x")', cat: 'Food' })); assert.ok(C.csvText(st).includes(`"'=HYPERLINK(""x"")"`));
});
