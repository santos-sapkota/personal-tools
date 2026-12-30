import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { messageFor } from '../components/FormDialog';
import { useToast } from '../components/Toast';
import { GOOGLE_CLIENT_ID } from '../google/clientId';
import { DriveError } from '../google/drive';
import { currentPass, forgetPass, startSignIn, takeSignInResult } from '../google/signIn';
import { formatDay, toDay } from '../dates';
import type { DeviceInfo, Saved } from '../storage/itemDatabase';
import { ChooseRecordsForm } from './ChooseRecordsForm';
import {
  syncWithDrive,
  type Contents,
  type Keep,
  type SyncedTool,
  type SyncResult,
} from './driveSync';
import { countChangesSince } from './merge';

/** False until the app has been given its Google client ID. */
export const canSync = GOOGLE_CLIENT_ID !== '';

interface Sync {
  isSyncing: boolean;
  /** Syncs with Google Drive, signing in first if needed. */
  sync: (keep?: Keep) => Promise<void>;
  device: DeviceInfo;
  /** Changes made here since the last sync. */
  waiting: number;
}

const SyncContext = createContext<Sync>({
  isSyncing: false,
  sync: async () => {},
  device: {},
  waiting: 0,
});

/** Sync for the tool that is open. */
export const useSync = () => useContext(SyncContext);

interface Props<Value> {
  tool: SyncedTool<Value>;
  saved: Saved<Value>;
  /** Shows the records again after sync changed them. */
  reload: () => Promise<void>;
  children: ReactNode;
}

export function SyncProvider<Value>({ tool, saved, reload, children }: Props<Value>) {
  const [choice, setChoice] = useState<{ device: Contents; drive: Contents } | null>(null);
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
      show(await syncWithDrive(tool, pass, keep));
    } catch (problem) {
      if (problem instanceof DriveError && problem.needsSignIn) forgetPass();
      showToast({ message: problem instanceof DriveError ? problem.message : messageFor(problem) });
    } finally {
      await reload();
      isBusy.current = false;
      setIsSyncing(false);
    }
  }

  function show(result: SyncResult<Value>) {
    switch (result.type) {
      case 'synced':
        return showToast({ message: `Synced${describeReceived(result.received)}` });
      case 'tookDrive':
        return showToast({
          message: 'Now using the records from Google Drive',
          action: {
            label: 'Undo',
            run: () => void tool.database.replaceEverything(result.before).then(reload),
          },
        });
      case 'nothingYet':
        return showToast({ message: tool.nothingYet });
      case 'mustChoose':
        return setChoice(result);
    }
  }

  // Coming back from Google's page carries on with the sync that sent the person there.
  useEffect(() => {
    const result = takeSignInResult();
    if (result?.ok) void sync();
    else if (result) showToast({ message: result.message });
  });

  const { device } = saved;
  const waiting = countChangesSince(saved, device.lastSyncedAt);
  return (
    <SyncContext value={{ isSyncing, sync, device, waiting }}>
      {children}
      {choice && <ChooseRecordsForm {...choice} onClose={() => setChoice(null)} />}
    </SyncContext>
  );
}

function describeReceived(count: number): string {
  if (count === 0) return '';
  return `. ${count} ${count === 1 ? 'change' : 'changes'} came from your other device.`;
}

/** How sync is doing, for the settings screen. */
export function describeSync({ isSyncing, device, waiting }: Sync): string {
  if (isSyncing) return 'Syncing…';
  if (!device.lastSyncedAt) return 'Keeps your phone and computer the same';
  const day = formatDay(toDay(new Date(device.lastSyncedAt)));
  const changes = waiting ? `, ${waiting} ${waiting === 1 ? 'change' : 'changes'} since` : '';
  return `Last synced ${day} as ${device.syncEmail}${changes}`;
}
