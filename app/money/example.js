/* Made-up records for trying the app, dated back from today. */
import { iso } from './core.js';
export function example() {
  const R = new Map(), now = new Date(), day = 864e5, t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let n = 0;
  const put = (k, v) => R.set(k, { k, v, u: 1000 + R.size });
  put('s:base', 'NPR'); put('s:rate', 150);
  put('s:family', ['Partner', 'Mum', 'Dad', 'Aunt', 'Niece']); put('s:together', 'Partner');
  put('s:before', { Partner: 412000, Mum: 36500, Dad: 380000, Aunt: 215000, Niece: 9400 });
  put('s:budgets', [{ c: 'Food', a: 14000 }, { c: 'Transport', a: 5000 }, { c: 'Shopping', a: 8000 }]);
  [['cash', 'Cash', 'cash', 'NPR', 6500], ['main', 'Main bank', 'bank', 'NPR', 148000], ['sal', 'Salary bank', 'bank', 'NPR', 212000], ['wal', 'Phone wallet', 'wallet', 'NPR', 3200],
    ['cc', 'Credit card', 'credit', 'NPR', -9400, 150000, 29], ['usd', 'Dollar card', 'dollar', 'USD', 45, 500], ['trip', 'Travel savings', 'savings', 'NPR', 60000], ['shr', 'Shares', 'shares', 'NPR', 85000],
  ].forEach(([id, name, type, cur, open, limit, due], i) => put('a:' + id, { name, type, cur, open, limit: limit || null, due: due || null, hidden: false, n: i }));
  const add = (ago, type, amt, acc, o = {}) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago, 9 + n % 10, (n * 7) % 60);
    put('t:s' + n, { type, amt, acc, cur: acc === 'usd' ? 'USD' : 'NPR', note: '', date: iso(d), ts: Math.min(+d, Date.now() - n), rate: acc === 'usd' ? 150 : null, ...o });
    n++;
  };
  for (let m = 5; m >= 0; m--) {
    const p = (dd, ...a) => { const g = Math.round((t0 - new Date(now.getFullYear(), now.getMonth() - m, dd)) / day); if (g >= 0) add(g, ...a); };
    p(1, 'income', 96000 + m * 500, 'sal', { cat: 'Salary' });
    p(2, 'transfer', 40000, 'sal', { to: 'main', toAmt: 40000, fee: 10, note: 'Monthly spending' });
    p(2, 'expense', 18000, 'main', { cat: 'Home and bills', note: 'Room rent' });
    p(3, 'transfer', 5000, 'main', { to: 'wal', toAmt: 5000 });
    p(3, 'transfer', 10000, 'sal', { to: 'trip', toAmt: 10000 });
    p(4, 'expense', 4200 + m * 130, 'cc', { cat: 'Groceries' });
    p(5, 'expense', 1500, 'main', { cat: 'Home and bills', note: 'Internet' });
    p(6, 'expense', 780, 'wal', { cat: 'Transport', note: 'Taxi' });
    p(7, 'expense', 10000, 'sal', { cat: 'Pocket money', fw: 'Partner' });
    p(8, 'expense', 2350 + m * 90, 'cc', { cat: 'Food', note: 'Eating out' });
    p(9, 'transfer', 4000, 'main', { to: 'cash', toAmt: 4000, note: 'ATM' });
    p(10, 'expense', 1100 + m * 60, 'wal', { cat: 'Food', fw: 'Together', note: 'Dinner out' });
    p(11, 'expense', 650, 'cash', { cat: 'Food', note: 'Lunch' });
    p(12, 'hold', 52000, 'main', { person: 'Mum', topic: 'Rent', note: 'House rent received' });
    p(13, 'expense', 5200 - m * 300, 'cc', { cat: 'Shopping', note: 'Clothing' });
    p(15, 'expense', 20, 'usd', { cat: 'Phone and subscriptions', note: 'Software' });
    if (m) p(16, 'repay', 52000, 'main', { person: 'Mum', topic: 'Rent', dir: 'out', dCur: 'NPR', dAmt: 52000 });
    p(17, 'expense', 900, 'cash', { cat: 'Transport', note: 'Fuel' });
    p(18, 'expense', 1600 + m * 250, 'main', { cat: 'Health', fw: 'Aunt', note: 'Medicine' });
    p(23, 'transfer', 9000, 'main', { to: 'cc', toAmt: 9000, note: 'Card bill' });
  }
  add(170, 'adjust', 17500, null, { person: 'Prakash', topic: 'General', dir: 'in', reason: 'old', note: 'From before this app' });
  add(150, 'transfer', 30000, 'main', { to: 'usd', toAmt: 200, fee: 250, note: 'Card load' });
  add(120, 'borrow', 250000, 'main', { person: 'Mira Aunty', topic: 'Dhukuti', note: 'First round' });
  add(118, 'transfer', 200000, 'main', { to: 'shr', toAmt: 200000, note: 'For shares' });
  add(95, 'expense', 42000, 'sal', { cat: 'Education', fw: 'Partner', note: 'College fee' });
  add(85, 'repay', 60000, 'sal', { person: 'Mira Aunty', topic: 'Dhukuti', dir: 'out', dCur: 'NPR', dAmt: 60000 });
  add(66, 'lend', 4650, 'cc', { person: 'Suman', topic: 'Flights', note: 'Flight ticket' });
  add(60, 'give', 30000, 'sal', { person: 'Dad' });
  add(50, 'borrow', 12000, 'cash', { person: 'Nisha', topic: 'General' });
  [[47, 'Transport', 3200, 'Bus tickets'], [46, 'Stay', 7600, 'Two nights'], [46, 'Food', 2450, 'Dinner by the lake'], [45, 'Transport', 1800, 'Taxi']]
    .forEach(([g, cat, v, note]) => add(g, 'expense', v, 'main', { cat, note, fw: 'Together', project: 'Lake trip' }));
  add(30, 'adjust', 2000, null, { person: 'Nisha', topic: 'General', dir: 'in', reason: 'close' });
  add(29, 'repay', 10000, 'main', { person: 'Nisha', topic: 'General', dir: 'out', dCur: 'NPR', dAmt: 10000 });
  add(24, 'lend', 85000, 'sal', { person: 'Mira Aunty', topic: 'Bike', note: 'Bike down payment' });
  add(20, 'expense', 14500, 'sal', { cat: 'Health', fw: 'Aunt', note: 'Hospital' });
  add(14, 'expense', 1200, 'cash', { cat: 'Gifts and festivals', fw: 'Niece', note: 'Birthday' });
  add(3, 'split', 3600, 'wal', { cat: 'Food', topic: 'General', paidBy: 'me', shares: [{ p: 'Kabir', amt: 1200 }, { p: 'Rina', amt: 1200 }], note: 'Dinner with friends' });
  add(2, 'split', 2400, null, { cat: 'Fun', topic: 'General', paidBy: 'them', person: 'Rina', mine: 800, note: 'Movie night' });
  add(1, 'expense', 320, 'cash', { cat: 'Food', note: 'Lunch' });
  add(0, 'expense', 450, 'wal', { cat: 'Transport', note: 'Taxi' });
  return R;
}
