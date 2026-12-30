import type { AccountKind, EntryType } from './types';

export const ENTRY_TYPE_NAMES: Record<EntryType, string> = {
  expense: 'Expense',
  income: 'Income',
  transfer: 'Transfer',
  sharedBill: 'Shared bill',
  lent: 'Lent',
  borrowed: 'Borrowed',
  repayment: 'Repayment',
  oldBalance: 'Old balance',
  given: 'Given',
  held: 'Held for someone',
};

export const ACCOUNT_KIND_NAMES: Record<AccountKind, string> = {
  cash: 'Cash',
  bank: 'Bank or debit card',
  wallet: 'Digital wallet',
  savings: 'Savings',
  shares: 'Shares, at the price you paid',
  credit: 'Credit card',
  dollar: 'Dollar card',
};

export const BANK_FEES = 'Bank fees';
export const OTHER = 'Other';
export const SPENDING_CATEGORIES = [
  'Food',
  'Groceries',
  'Transport',
  'Stay',
  'Home and bills',
  'Health',
  'Education',
  'Pocket money',
  'Shopping',
  'Gifts and festivals',
  'Phone and subscriptions',
  'Insurance',
  'Fun',
  BANK_FEES,
  OTHER,
];
export const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Business',
  'Interest',
  'Dividends and share profit',
  'Gift',
  'Refund',
  'Other income',
];

export const CURRENCIES = [
  'NPR',
  'INR',
  'USD',
  'EUR',
  'GBP',
  'AUD',
  'CAD',
  'JPY',
  'AED',
  'QAR',
  'SGD',
  'MYR',
  'KRW',
];

export const ME = 'Me';
export const TOGETHER = 'Together';
export const GENERAL_TOPIC = 'General';
export const MONEY_GIVEN = 'Money given';
