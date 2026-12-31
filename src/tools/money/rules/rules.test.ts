import { describe, expect, it } from 'vitest';
import { toMoneyData } from '../storage/items';
import { exampleItems } from '../storage/exampleData';
import { renamePerson } from './people';
import { familyReport, projectReport } from './reports';
import { summarise } from './summary';
import { moneyData } from './testData';
import { whereItWent } from './whereItWent';

const always = () => true;
const rentHeld = { type: 'held', amount: 52000, person: 'Mum', topic: 'Rent' } as const;

describe('where I stand', () => {
  it('never counts money held for someone as income or as mine', () => {
    const data = moneyData(rentHeld);
    const { standing } = summarise(data);
    expect(standing).toMatchObject({ inAccounts: 152000, holding: 52000, reallyMine: 100000 });
    expect(whereItWent(data, always).income).toBe(0);
  });

  it('clears held money once it is passed on', () => {
    const data = moneyData(rentHeld, {
      type: 'repayment',
      amount: 52000,
      person: 'Mum',
      topic: 'Rent',
      direction: 'out',
      debtCurrency: 'NPR',
      debtAmount: 52000,
    });
    expect(summarise(data).standing).toMatchObject({ inAccounts: 100000, holding: 0 });
    expect(whereItWent(data, always).total).toBe(0);
  });

  it('keeps cards, shares, loans and debts apart', () => {
    const { standing } = summarise(
      moneyData(
        { type: 'expense', amount: 3000, accountId: 'card' },
        { type: 'transfer', amount: 20000, toAccountId: 'shares', amountReceived: 20000 },
        { type: 'lent', amount: 5000, person: 'Hari' },
        { type: 'borrowed', amount: 7000, person: 'Sita' },
      ),
    );
    expect(standing).toEqual({
      inAccounts: 82000,
      shares: 20000,
      cardDebt: 3000,
      owedToMe: 5000,
      iOwe: 7000,
      holding: 0,
      reallyMine: 72000,
      altogether: 97000,
    });
  });

  it('moves no money when an old balance is closed without paying', () => {
    const old = { type: 'oldBalance', amount: 9000, person: 'Hari' } as const;
    const data = moneyData(
      { ...old, direction: 'out', reason: 'old' },
      { ...old, direction: 'in', reason: 'closed' },
    );
    expect(summarise(data).standing).toMatchObject({ inAccounts: 100000, iOwe: 0 });
    expect(whereItWent(data, always).total).toBe(0);
  });
});

describe('reports', () => {
  const data = moneyData(
    { type: 'given', amount: 1000, person: 'Dad', project: 'Dashain' },
    { type: 'transfer', amount: 500, toAccountId: 'savings', amountReceived: 500, fee: 10 },
    { type: 'expense', amount: 700, forWhom: 'Together', project: 'Dashain' },
    { type: 'expense', amount: 300, forWhom: 'Mum', category: 'Health' },
  );

  it('shows given money apart from spending, and fees as bank fees', () => {
    const january = summarise(data).months.get('2027-01');
    expect(january).toMatchObject({ given: 1000, spent: 1010 });
    expect(january?.byCategory.get('Bank fees')).toBe(10);
  });

  it('counts time together apart from what the partner was given', () => {
    const totals = Object.fromEntries(familyReport(data, 2027).map((row) => [row.person, row]));
    expect(totals.Dad.total).toBe(1000);
    expect(totals.Mum.total).toBe(300);
    expect(totals.Partner).toMatchObject({ total: 0, spentTogether: 700 });
  });

  it('adds up everything in a project', () => {
    expect(projectReport(data)).toMatchObject([{ name: 'Dashain', total: 1700 }]);
  });
});

describe('where it went', () => {
  it('splits a payment that clears a loan and then creates a debt', () => {
    const result = whereItWent(
      moneyData(
        { type: 'lent', amount: 1000, person: 'Hari' },
        {
          type: 'repayment',
          amount: 1500,
          person: 'Hari',
          direction: 'in',
          debtCurrency: 'NPR',
          debtAmount: 1500,
        },
      ),
      always,
    );
    expect(result.cameIn).toEqual([{ name: 'Borrowed', amount: 500 }]);
  });

  it('adds up to the same total on both sides', () => {
    const data = toMoneyData(exampleItems().values(), 'NPR');
    const months = [...summarise(data).months.keys()];
    for (const month of ['', ...months]) {
      const { cameIn, total } = whereItWent(data, (day) => day.startsWith(month));
      const totalIn = cameIn.reduce((sum, flow) => sum + flow.amount, 0);
      expect(totalIn).toBeCloseTo(total, 1);
    }
  });
});

describe('renaming a person', () => {
  it('changes every entry and setting but no balance', () => {
    const data = toMoneyData(exampleItems().values(), 'NPR');
    const renamed = renamePerson(data, 'Mum', 'Mother');
    const changed = new Map(renamed.entries.map((entry) => [entry.id, entry]));
    const after = {
      ...data,
      settings: renamed.settings,
      entries: data.entries.map((entry) => changed.get(entry.id) ?? entry),
    };
    expect(JSON.stringify(after)).not.toContain('"Mum"');
    expect(after.settings.providedBefore.Mother).toBe(40000);
    expect(summarise(after).standing).toEqual(summarise(data).standing);
  });
});
