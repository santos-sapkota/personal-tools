import { useState } from 'react';
import { Stepper } from '../../../../shared/components/Choosers';
import { OpeningRow } from '../../../../shared/components/Rows';
import { thisYear } from '../../../../shared/dates';
import { PartLines } from '../../components/PartLines';
import { familyReport } from '../../rules/reports';
import { useOpenForm } from '../../state/FormsContext';
import { useMoney } from '../../state/MoneyContext';

/** What I provided for each family member in a year. */
export function FamilyReport() {
  const { data, money, wholeMoney } = useMoney();
  const openForm = useOpenForm();
  const [year, setYear] = useState(thisYear());
  const { providedBefore } = data.settings;

  if (!data.settings.family.length) {
    return (
      <>
        <p className="soft">Add your family in Settings to see what you provide for each person.</p>
        <button className="show-more" onClick={() => openForm({ form: 'family' })}>
          Add family
        </button>
      </>
    );
  }
  return (
    <>
      <Stepper label={String(year)} unit="year" onStep={(step) => setYear(year + step)} />
      <p className="soft report-summary">What you’ve provided for each person</p>
      {familyReport(data, year).map(({ person, total, parts, spentTogether }) => (
        <OpeningRow key={person} title={person} value={wholeMoney(total)}>
          {parts.size ? <PartLines parts={parts} /> : <p>Nothing this year.</p>}
          {spentTogether > 0 && (
            <p>Also {wholeMoney(spentTogether)} spent together, not counted above.</p>
          )}
          {providedBefore[person] && <p>Before this app: {money(providedBefore[person])}</p>}
        </OpeningRow>
      ))}
    </>
  );
}
