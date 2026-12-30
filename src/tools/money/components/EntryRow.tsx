import { ButtonRow } from '../../../shared/components/Rows';
import type { Entry } from '../model/types';
import { useDescribeEntry } from '../state/useDescribeEntry';
import { useOpenForm } from '../state/FormsContext';

/** An entry in a list. Tap it to edit, copy or delete. */
export function EntryRow({ entry }: { entry: Entry }) {
  const openForm = useOpenForm();
  const { title, details, amount } = useDescribeEntry()(entry);
  return (
    <ButtonRow
      title={title}
      note={details}
      value={amount}
      onClick={() => openForm({ form: 'entry', draft: { original: entry } })}
    />
  );
}
