import { useState } from 'react';
import { AmountField, SelectField, SideBySide, TextField } from '../../../shared/components/Fields';
import { FormDialog, FormError, messageFor } from '../../../shared/components/FormDialog';
import { useToast } from '../../../shared/components/Toast';
import { newId } from '../../../shared/ids';
import { parseAmount, round2 } from '../../../shared/numbers';
import { ACCOUNT_KIND_NAMES } from '../model/choices';
import type { Account, AccountKind } from '../model/types';
import { useMoney } from '../state/MoneyContext';
import { accountChange, accountKey, settingChanges } from '../storage/items';
import { amountText, optionalAmount } from './readAmount';

const NAME_EXAMPLES: Record<AccountKind, string> = {
  cash: 'Pocket cash',
  bank: 'Everyday bank',
  wallet: 'Phone wallet',
  savings: 'Travel savings',
  shares: 'My shares',
  credit: 'Credit card',
  dollar: 'Dollar card',
};

interface Props {
  /** The account to edit, or nothing to add one. */
  account?: Account;
  kind?: AccountKind;
  onClose: () => void;
}

export function AccountForm({ account, kind: firstKind = 'bank', onClose }: Props) {
  const { data, summary, saved, save } = useMoney();
  const { mainCurrency, dollarRate } = data.settings;
  const showToast = useToast();

  const balanceNow = account ? (summary.accountBalances.get(account.id) ?? 0) : null;
  const [kind, setKind] = useState<AccountKind>(account?.kind ?? firstKind);
  const [name, setName] = useState(account?.name ?? '');
  const [chosenCurrency, setCurrency] = useState(account?.currency ?? mainCurrency);
  const [balance, setBalance] = useState(
    // A credit card shows what is owed, which is saved as a negative balance.
    amountText(balanceNow !== null && kind === 'credit' ? round2(-balanceNow) : balanceNow),
  );
  const [limit, setLimit] = useState(amountText(account?.limit));
  const [dueDay, setDueDay] = useState(amountText(account?.dueDay));
  const [rate, setRate] = useState('');

  const isCard = kind === 'credit' || kind === 'dollar';
  const currency = kind === 'dollar' && !account ? 'USD' : chosenCurrency;
  const isUsed = data.entries.some(
    (entry) =>
      ('accountId' in entry && entry.accountId === account?.id) ||
      (entry.type === 'transfer' && entry.toAccountId === account?.id),
  );

  function readAccount(): Account {
    const tidyName = name.trim();
    if (!tidyName) throw new FormError('Give the account a name.');
    if (/\d{8,}/.test(tidyName.replace(/[\s-]/g, ''))) {
      throw new FormError('Use a nickname, not a card or account number.');
    }
    const typed = balance.trim() ? parseAmount(balance) : 0;
    if (typed === null) throw new FormError('Check the balance.');
    const day = kind === 'credit' ? optionalAmount(dueDay, 'Check the due day.') : null;
    if (day && (day > 31 || day % 1)) throw new FormError('The due day is between 1 and 31.');

    const newBalance = kind === 'credit' ? -typed : typed;
    return {
      id: account?.id ?? newId(),
      name: tidyName,
      kind,
      currency,
      // Entries stay as they are, so a corrected balance moves the starting point instead.
      openingBalance:
        account && balanceNow !== null
          ? round2(account.openingBalance + newBalance - balanceNow)
          : newBalance,
      limit: isCard ? optionalAmount(limit, 'Check the limit.') : null,
      dueDay: day,
      hidden: account?.hidden ?? false,
      order: account?.order ?? Date.now(),
    };
  }

  async function submit() {
    const newRate = optionalAmount(rate, 'Check the dollar rate.');
    await save(
      [
        ...settingChanges({ mainCurrency, ...(newRate && { dollarRate: newRate }) }),
        accountChange(readAccount()),
      ],
      { startedAt: saved.device.startedAt ?? Date.now() },
    );
    onClose();
    showToast({ message: 'Account saved' });
    // Asks the browser not to clear the records when space runs low.
    void navigator.storage?.persist?.();
  }

  async function toggleHidden(account: Account) {
    try {
      await save([accountChange({ ...account, hidden: !account.hidden })]);
      onClose();
    } catch (problem) {
      showToast({ message: messageFor(problem) });
    }
  }

  async function remove(account: Account) {
    try {
      await save([{ key: accountKey(account.id), value: null }]);
      onClose();
      showToast({
        message: 'Account deleted',
        action: { label: 'Undo', run: () => void save([accountChange(account)]) },
      });
    } catch (problem) {
      showToast({ message: messageFor(problem) });
    }
  }

  return (
    <FormDialog
      title={account ? 'Edit account' : 'Add account'}
      submitLabel="Save account"
      onSubmit={submit}
      onClose={onClose}
      otherButtons={
        account && (
          <>
            <button type="button" onClick={() => toggleHidden(account)}>
              {account.hidden ? 'Show again' : 'Hide'}
            </button>
            {!isUsed && (
              <button type="button" onClick={() => remove(account)}>
                Delete
              </button>
            )}
          </>
        )
      }
    >
      {!(account && isCard) && (
        <SelectField
          label="Kind"
          value={kind}
          onChange={setKind}
          options={kindOptions(account !== undefined)}
        />
      )}
      <TextField
        label="Name"
        value={name}
        onChange={setName}
        maxLength={40}
        placeholder={NAME_EXAMPLES[kind]}
        hint="A nickname is enough. Never enter a card number."
      />
      <AmountField
        label={`${balanceLabel(kind)} (${currency})`}
        value={balance}
        onChange={setBalance}
        placeholder="0"
        hint={balanceHint(kind, account !== undefined)}
      />
      {!account && kind !== 'dollar' && mainCurrency !== 'USD' && (
        <details className="more-details">
          <summary>
            <span>Currency</span>
            <span className="soft">{currency}</span>
          </summary>
          <div>
            <SelectField
              label="Kept in"
              value={currency}
              onChange={setCurrency}
              options={[mainCurrency, 'USD']}
            />
          </div>
        </details>
      )}
      {kind === 'credit' && (
        <SideBySide>
          <AmountField label="Credit limit" value={limit} onChange={setLimit} />
          <AmountField
            label="Bill due on day"
            value={dueDay}
            onChange={setDueDay}
            placeholder="1 to 31"
          />
        </SideBySide>
      )}
      {kind === 'dollar' && (
        <AmountField
          label="Yearly loading limit (USD)"
          value={limit}
          onChange={setLimit}
          hint="Optional. Use the limit your bank gave you."
        />
      )}
      {currency !== mainCurrency && !dollarRate && (
        <AmountField
          label={`One dollar in ${mainCurrency}`}
          value={rate}
          onChange={setRate}
          hint="Used to count this account in your totals."
        />
      )}
    </FormDialog>
  );
}

/** Cards can't become other kinds once added, because their balance works differently. */
function kindOptions(isEditing: boolean) {
  const kinds = Object.entries(ACCOUNT_KIND_NAMES) as [AccountKind, string][];
  return isEditing ? kinds.filter(([kind]) => kind !== 'credit' && kind !== 'dollar') : kinds;
}

function balanceLabel(kind: AccountKind): string {
  if (kind === 'credit') return 'You owe right now';
  if (kind === 'shares') return 'What you paid for them';
  return 'Balance right now';
}

function balanceHint(kind: AccountKind, isEditing: boolean): string | undefined {
  if (isEditing) return 'Change this to match your real balance.';
  if (kind === 'shares') return 'When you buy more, add a transfer into this account.';
  return undefined;
}
