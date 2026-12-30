import { createContext, useContext, useState, type ReactNode } from 'react';
import { AccountForm } from '../forms/AccountForm';
import { BudgetsForm } from '../forms/BudgetsForm';
import { ChooseRecordsForm } from '../forms/ChooseRecordsForm';
import { DollarRateForm } from '../forms/DollarRateForm';
import { EraseForm } from '../forms/EraseForm';
import { FamilyForm } from '../forms/FamilyForm';
import { OpenBackupForm } from '../forms/OpenBackupForm';
import { RenameForm } from '../forms/RenameForm';
import { EntryForm } from '../forms/entry/EntryForm';
import type { EntryDraft } from '../forms/entry/draft';
import type { Account, AccountKind } from '../model/types';
import type { Backup } from '../storage/backup';
import type { Contents } from '../storage/sync';
import { SyncProvider } from './SyncContext';

/** Which form to show, and what it starts with. */
export type FormRequest =
  | { form: 'entry'; draft?: Partial<EntryDraft> }
  | { form: 'account'; account?: Account; kind?: AccountKind }
  | { form: 'budgets' }
  | { form: 'dollarRate' }
  | { form: 'family' }
  | { form: 'rename'; person: string }
  | { form: 'openBackup'; backup: Backup }
  | { form: 'chooseRecords'; device: Contents; drive: Contents }
  | { form: 'erase' };

const FormsContext = createContext<(request: FormRequest) => void>(() => {});

/** Gives a function that opens a form over whatever screen is showing. */
export const useOpenForm = () => useContext(FormsContext);

export function FormsProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<{ id: number; form: FormRequest } | null>(null);
  const openForm = (form: FormRequest) => setRequest({ id: Date.now(), form });

  return (
    <FormsContext value={openForm}>
      <SyncProvider>
        {children}
        {request && (
          <Form key={request.id} request={request.form} onClose={() => setRequest(null)} />
        )}
      </SyncProvider>
    </FormsContext>
  );
}

function Form({ request, onClose }: { request: FormRequest; onClose: () => void }) {
  switch (request.form) {
    case 'entry':
      return <EntryForm start={request.draft} onClose={onClose} />;
    case 'account':
      return <AccountForm account={request.account} kind={request.kind} onClose={onClose} />;
    case 'budgets':
      return <BudgetsForm onClose={onClose} />;
    case 'dollarRate':
      return <DollarRateForm onClose={onClose} />;
    case 'family':
      return <FamilyForm onClose={onClose} />;
    case 'rename':
      return <RenameForm person={request.person} onClose={onClose} />;
    case 'openBackup':
      return <OpenBackupForm backup={request.backup} onClose={onClose} />;
    case 'chooseRecords':
      return <ChooseRecordsForm {...request} onClose={onClose} />;
    case 'erase':
      return <EraseForm onClose={onClose} />;
  }
}
