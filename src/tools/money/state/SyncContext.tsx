import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { messageFor } from '../../../shared/components/FormDialog';
import { useToast } from '../../../shared/components/Toast';
import { GOOGLE_CLIENT_ID } from '../../../shared/google/clientId';
import { DriveError } from '../../../shared/google/drive';
import {
  currentPass,
  forgetPass,
  startSignIn,
  takeSignInResult,
} from '../../../shared/google/signIn';
import { replaceEverything } from '../storage/database';
import { syncWithDrive, type Keep, type SyncResult } from '../storage/sync';
import { useOpenForm } from './FormsContext';
import { useMoney } from './MoneyContext';

/** False until the app has been given its Google client ID. */
export const canSync = GOOGLE_CLIENT_ID !== '';

interface Sync {
  isSyncing: boolean;
  /** Syncs with Google Drive, signing in first if needed. */
  sync: (keep?: Keep) => Promise<void>;
}

const SyncContext = createContext<Sync>({ isSyncing: false, sync: async () => {} });

export const useSync = () => useContext(SyncContext);

export function SyncProvider({ children }: { children: ReactNode }) {
  const { saved, reload } = useMoney();
  const openForm = useOpenForm();
  const showToast = useToast();
  const [isSyncing, setIsSyncing] = useState(false);
  const isBusy = useRef(false);

  async function sync(keep?: Keep) {
    if (isBusy.current) return;
    if (!navigator.onLine) {
      showToast({ message: 'You’re offline. Everything is saved here, so sync when you’re back.' });
      return;
    }
    const pass = currentPass();
    if (!pass) {
      startSignIn(saved.device.syncEmail);
      return;
    }

    isBusy.current = true;
    setIsSyncing(true);
    try {
      show(await syncWithDrive(pass, keep));
    } catch (problem) {
      if (problem instanceof DriveError && problem.needsSignIn) forgetPass();
      showToast({ message: problem instanceof DriveError ? problem.message : messageFor(problem) });
    } finally {
      await reload();
      isBusy.current = false;
      setIsSyncing(false);
    }
  }

  function show(result: SyncResult) {
    switch (result.type) {
      case 'synced':
        return showToast({ message: `Synced${describeReceived(result.received)}` });
      case 'tookDrive':
        return showToast({
          message: 'Now using the records from Google Drive',
          action: {
            label: 'Undo',
            run: () => void replaceEverything(result.before).then(reload),
          },
        });
      case 'nothingYet':
        return showToast({ message: 'Nothing in your Drive yet. Add an account, then sync.' });
      case 'mustChoose':
        return openForm({ form: 'chooseRecords', device: result.device, drive: result.drive });
    }
  }

  // Coming back from Google's page carries on with the sync that sent the person there.
  useEffect(() => {
    const result = takeSignInResult();
    if (result?.ok) void sync();
    else if (result) showToast({ message: result.message });
  });

  return <SyncContext value={{ isSyncing, sync }}>{children}</SyncContext>;
}

function describeReceived(count: number): string {
  if (count === 0) return '';
  return `. ${count} ${count === 1 ? 'change' : 'changes'} came from your other device.`;
}
