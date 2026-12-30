import { SelectField } from '../../../shared/components/Fields';
import { ACCOUNT_KIND_NAMES, CURRENCIES } from '../model/choices';
import type { AccountKind } from '../model/types';
import { useOpenForm } from '../state/FormsContext';
import { useMoney } from '../state/MoneyContext';
import { canSync, useSync } from '../../../shared/sync/SyncContext';
import { useChooseBackup } from '../state/useChooseBackup';
import { exampleItems } from '../storage/exampleData';
import { settingChanges } from '../storage/items';

/** What Home shows until there is an account. */
export function SetupScreen() {
  const { data, save, replaceEverything } = useMoney();
  const openForm = useOpenForm();
  const chooseBackup = useChooseBackup();
  const { sync, isSyncing } = useSync();
  const kinds = Object.entries(ACCOUNT_KIND_NAMES) as [AccountKind, string][];

  const showExample = () =>
    replaceEverything({
      items: exampleItems(),
      device: { isExample: true, startedAt: Date.now() },
    });

  return (
    <main className="screen">
      <h1>Let’s set up your money</h1>
      <p className="soft setup-intro">
        Add your first account to begin. Everything you enter stays on this device
        {canSync && ', unless you sync it with your own Google Drive'}.
      </p>
      <SelectField
        label="Main currency"
        options={CURRENCIES}
        value={data.settings.mainCurrency}
        onChange={(mainCurrency) => void save(settingChanges({ mainCurrency }))}
      />
      <div className="account-kinds">
        {kinds.map(([kind, name]) => (
          <button key={kind} onClick={() => openForm({ form: 'account', kind })}>
            {name}
          </button>
        ))}
      </div>
      <p className="soft">Already have records, or just looking?</p>
      <div className="buttons">
        {canSync && (
          <button disabled={isSyncing} onClick={() => void sync()}>
            {isSyncing ? 'Syncing…' : 'Get them from Google Drive'}
          </button>
        )}
        <button onClick={chooseBackup}>Open a backup</button>
        <button onClick={showExample}>Try it with example data</button>
      </div>
    </main>
  );
}
