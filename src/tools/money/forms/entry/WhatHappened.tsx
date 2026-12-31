import { FormDialog } from '../../../../shared/components/FormDialog';
import { ButtonRow } from '../../../../shared/components/Rows';
import { OWN_MONEY, WITH_PEOPLE, type Happening } from '../../model/happenings';
import type { EntryType } from '../../model/types';

interface Props {
  onChoose: (type: EntryType) => void;
  onClose: () => void;
}

/** The first step of adding an entry, so the form after it only asks what that entry needs. */
export function WhatHappened({ onChoose, onClose }: Props) {
  const rows = (happenings: Happening[]) =>
    happenings.map(({ type, icon, title, note }) => (
      <ButtonRow key={type} icon={icon} title={title} note={note} onClick={() => onChoose(type)} />
    ));

  return (
    <FormDialog title="What happened?" onClose={onClose}>
      <div>
        {rows(OWN_MONEY)}
        <h3 className="group-title">With other people</h3>
        {rows(WITH_PEOPLE)}
      </div>
    </FormDialog>
  );
}
