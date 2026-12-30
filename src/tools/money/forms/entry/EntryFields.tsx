import {
  AmountField,
  SelectField,
  SideBySide,
  TextField,
} from '../../../../shared/components/Fields';
import { parseAmount, sum } from '../../../../shared/numbers';
import { TOGETHER } from '../../model/choices';
import { knownPeople } from '../../rules/people';
import { useMoney } from '../../state/MoneyContext';
import {
  currencyOf,
  sharesOf,
  SOMEONE_ELSE,
  topicsIn,
  usesNoAccount,
  whoChoices,
  type EntryDraft,
} from './draft';

/* The parts of the entry form that only some types of entry need. */

interface FieldsProps {
  draft: EntryDraft;
  change: (changes: Partial<EntryDraft>) => void;
}

/** Accounts to choose from, with their balances. Hidden ones show only if already chosen. */
function useAccountOptions(draft: EntryDraft): [id: string, name: string][] {
  const { data, summary, money } = useMoney();
  return data.accounts
    .filter(({ id, hidden }) => !hidden || id === draft.accountId || id === draft.toAccountId)
    .map(({ id, name, currency }) => {
      const balance = summary.accountBalances.get(id) ?? 0;
      return [id, `${name} (${money(balance, currency)})`];
    });
}

export function AccountFields({ draft, change }: FieldsProps) {
  const options = useAccountOptions(draft);
  const moneyComesIn =
    ['income', 'borrowed', 'held'].includes(draft.type) ||
    (draft.type === 'repayment' && draft.direction === 'in');
  return (
    <SelectField
      label={moneyComesIn ? 'Into' : 'From'}
      options={options}
      value={draft.accountId}
      onChange={(accountId) => change({ accountId })}
    />
  );
}

export function TransferFields({ draft, change }: FieldsProps) {
  const { data, findAccount } = useMoney();
  const options = useAccountOptions(draft);
  const currency = currencyOf(data, draft);
  const toCurrency = findAccount(draft.toAccountId)?.currency;

  return (
    <>
      <SideBySide>
        <SelectField
          label="From"
          options={options}
          value={draft.accountId}
          onChange={(accountId) =>
            change({
              accountId,
              toAccountId: accountId === draft.toAccountId ? '' : draft.toAccountId,
            })
          }
        />
        <SelectField
          label="To"
          options={[['', 'Choose…'], ...options.filter(([id]) => id !== draft.accountId)]}
          value={draft.toAccountId}
          onChange={(toAccountId) => change({ toAccountId })}
        />
      </SideBySide>
      {toCurrency && toCurrency !== currency && (
        <AmountField
          label={`Amount that arrives (${toCurrency})`}
          value={draft.amountReceived}
          onChange={(amountReceived) => change({ amountReceived })}
          hint={
            data.settings.dollarRate
              ? 'Leave empty to use your saved dollar rate.'
              : 'Enter what actually landed on the card.'
          }
        />
      )}
      <details open={draft.original?.type === 'transfer' && draft.original.fee !== null}>
        <summary className="soft">Add a fee</summary>
        <AmountField
          label={`Fee (${currency})`}
          value={draft.fee}
          onChange={(fee) => change({ fee })}
          hint="Counted as Bank fees."
        />
      </details>
    </>
  );
}

/** Questions that come before the amount: who paid, and which way the money or debt goes. */
export function DebtFields({ draft, change }: FieldsProps) {
  if (draft.type === 'sharedBill') {
    return (
      <SelectField
        label="Who paid?"
        options={[
          ['me', 'I paid'],
          ['them', 'Someone else paid'],
        ]}
        value={draft.paidBy}
        onChange={(paidBy) => change({ paidBy })}
      />
    );
  }
  if (draft.type === 'repayment') {
    return (
      <SelectField
        label="Which way?"
        options={[
          ['in', 'They paid me back'],
          ['out', 'I paid them back'],
        ]}
        value={draft.direction}
        onChange={(direction) => change({ direction })}
      />
    );
  }
  if (draft.type === 'oldBalance') {
    return (
      <>
        <p className="small soft">
          For debts from before you started using this app. No account changes, and it doesn’t count
          as income or spending.
        </p>
        <SelectField
          label="Which way?"
          options={[
            ['in', 'They owe me'],
            ['out', 'I owe them'],
          ]}
          value={draft.direction}
          onChange={(direction) => change({ direction })}
        />
      </>
    );
  }
  return null;
}

/** Who it is with, about what, and in which currency. */
export function PersonFields({ draft, change }: FieldsProps) {
  const { data } = useMoney();
  const { type } = draft;
  const isBillIPaid = type === 'sharedBill' && !usesNoAccount(draft);
  const isWithOnePerson = !['expense', 'income', 'transfer'].includes(type) && !isBillIPaid;
  const hasTopic = isWithOnePerson && type !== 'given';

  const { mainCurrency } = data.settings;
  const currency = currencyOf(data, draft);
  const isForeignDebt =
    type === 'repayment' && (currency !== mainCurrency || draft.debtCurrency !== currency);
  const asksCurrency = isForeignDebt || (usesNoAccount(draft) && mainCurrency !== 'USD');

  return (
    <>
      {isWithOnePerson && (
        <TextField
          label={type === 'sharedBill' ? 'Who paid' : 'Person'}
          value={draft.person}
          onChange={(person) => change({ person })}
          suggestions={knownPeople(data)}
          maxLength={60}
        />
      )}
      {hasTopic && <TopicField draft={draft} change={change} />}
      {type === 'sharedBill' && draft.paidBy === 'them' && (
        <AmountField
          label={`Your share (${currency})`}
          value={draft.myShare}
          onChange={(myShare) => change({ myShare })}
        />
      )}
      {asksCurrency && (
        <SelectField
          label={type === 'repayment' ? 'Currency of the debt' : 'Currency'}
          options={[...new Set([mainCurrency, 'USD', draft.debtCurrency])]}
          value={draft.debtCurrency}
          onChange={(debtCurrency) => change({ debtCurrency })}
        />
      )}
      {type === 'repayment' && draft.debtCurrency !== currency && (
        <AmountField
          label={`Debt this clears (${draft.debtCurrency})`}
          value={draft.debtAmount}
          onChange={(debtAmount) => change({ debtAmount })}
        />
      )}
    </>
  );
}

function TopicField({ draft, change }: FieldsProps) {
  const { data } = useMoney();
  return (
    <TextField
      label="Topic"
      value={draft.topic}
      onChange={(topic) => change({ topic })}
      suggestions={topicsIn(data)}
      maxLength={40}
      placeholder="General"
      hint="Keeps separate matters apart, such as Bike or Dhukuti."
    />
  );
}

/** For a bill I paid: who shares it and what each of them owes. */
export function BillSharingFields({ draft, change }: FieldsProps) {
  const { data, money } = useMoney();
  if (draft.paidBy === 'them') return null;

  const shares = sharesOf(data, draft);
  const othersOwe = sum(shares.map(({ text }) => parseAmount(text) ?? 0));
  const myShare = (parseAmount(draft.amount) ?? 0) - othersOwe;

  return (
    <>
      <TextField
        label="Shared with"
        value={draft.sharedWith}
        onChange={(sharedWith) => change({ sharedWith })}
        placeholder="Asha, Bikash"
        hint="Separate names with commas. Leave yourself out."
      />
      {shares.length > 0 && (
        <>
          <SideBySide>
            {shares.map(({ person, text }) => (
              <AmountField
                key={person}
                label={`${person} owes`}
                value={text}
                onChange={(amount) =>
                  change({ customShares: { ...draft.customShares, [person]: amount } })
                }
              />
            ))}
          </SideBySide>
          <p>Your share: {money(myShare, currencyOf(data, draft))}</p>
        </>
      )}
      <TopicField draft={draft} change={change} />
    </>
  );
}

export function WhoFields({ draft, change }: FieldsProps) {
  const { data } = useMoney();
  const { together } = data.settings;
  const nameOf = (choice: string) =>
    choice === TOGETHER && together ? `Together (me and ${together})` : choice;

  return (
    <>
      <SelectField
        label="Who was it for?"
        options={[
          ...whoChoices(data).map((choice) => [choice, nameOf(choice)] as const),
          [SOMEONE_ELSE, 'Someone else…'] as const,
        ]}
        value={draft.forWhom}
        onChange={(forWhom) => change({ forWhom })}
      />
      {draft.forWhom === SOMEONE_ELSE && (
        <TextField
          label="Their name"
          value={draft.forWhomName}
          onChange={(forWhomName) => change({ forWhomName })}
          suggestions={knownPeople(data)}
          maxLength={60}
        />
      )}
    </>
  );
}
