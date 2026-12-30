import { OpeningRow } from '../../../../shared/components/Rows';
import { formatShortDay } from '../../../../shared/dates';
import { PartLines } from '../../components/PartLines';
import { projectReport } from '../../rules/reports';
import { useMoney } from '../../state/MoneyContext';

/** What each trip or project cost. */
export function TripsReport() {
  const { data, wholeMoney } = useMoney();
  const projects = projectReport(data);

  if (!projects.length) {
    return <p className="soft">Add a trip or project to an entry and it shows up here.</p>;
  }
  return projects.map(({ name, total, parts, firstDay, lastDay }) => {
    const days = [...new Set([firstDay, lastDay])].map(formatShortDay).join(' to ');
    return (
      <OpeningRow key={name} title={name} note={days} value={wholeMoney(total)}>
        <PartLines parts={parts} />
      </OpeningRow>
    );
  });
}
