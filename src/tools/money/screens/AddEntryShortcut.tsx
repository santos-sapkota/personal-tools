import { useEffect } from 'react';
import { ADDRESS } from '../addresses';
import { useOpenForm } from '../state/FormsContext';
import { useMoney } from '../state/MoneyContext';

/** Where the "Add entry" shortcut on the app's icon leads: Home, already asking what happened. */
export function AddEntryShortcut() {
  const { data } = useMoney();
  const openForm = useOpenForm();
  const hasAccounts = data.accounts.length > 0;

  useEffect(() => {
    location.replace(ADDRESS.home);
    if (hasAccounts) openForm({ form: 'entry' });
    // Runs once, when the shortcut is used.
  }, []);
  return null;
}
