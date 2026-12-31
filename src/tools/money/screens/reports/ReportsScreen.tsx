import { useState } from 'react';
import { LinkRow } from '../../../../shared/components/Rows';
import { Screen } from '../../../../shared/components/Screen';
import { thisMonth } from '../../../../shared/dates';
import { ADDRESS, reportAddress } from '../../addresses';
import { FamilyReport } from './FamilyReport';
import { MonthReport } from './MonthReport';
import { SixMonthsReport } from './SixMonthsReport';
import { TripsReport } from './TripsReport';
import { WhereItWentReport } from './WhereItWentReport';

const MORE_REPORTS = [
  { id: 'where-it-went', title: 'Where it all went', note: 'Spent, saved, lent or paid back' },
  { id: 'six-months', title: 'Last 6 months', note: 'Income beside spending' },
  { id: 'family', title: 'Family', note: 'What you provided for each person' },
  { id: 'trips', title: 'Trips and projects', note: 'What each one cost' },
] as const;

/** One month, with the other reports listed below it. Each of those has a screen of its own. */
export function ReportsScreen({ report }: { report?: string }) {
  // Shared, so moving between reports stays on the same month.
  const [month, setMonth] = useState(thisMonth());
  const chosen = MORE_REPORTS.find(({ id }) => id === report);

  if (!chosen) {
    return (
      <Screen title="Reports">
        <MonthReport month={month} onMonthChange={setMonth} />
        <h2 className="section-title">More reports</h2>
        {MORE_REPORTS.map(({ id, title, note }) => (
          <LinkRow key={id} href={reportAddress(id)} title={title} note={note} />
        ))}
      </Screen>
    );
  }

  function showMonth(month: string) {
    setMonth(month);
    location.hash = ADDRESS.reports;
  }
  return (
    <main className="screen report">
      <a className="back-link" href={ADDRESS.reports}>
        ‹ Reports
      </a>
      <div className="screen-title">
        <h1>{chosen.title}</h1>
      </div>
      {chosen.id === 'where-it-went' && (
        <WhereItWentReport month={month} onMonthChange={setMonth} />
      )}
      {chosen.id === 'six-months' && <SixMonthsReport lastMonth={month} onOpenMonth={showMonth} />}
      {chosen.id === 'family' && <FamilyReport />}
      {chosen.id === 'trips' && <TripsReport />}
    </main>
  );
}
