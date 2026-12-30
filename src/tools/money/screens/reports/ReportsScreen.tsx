import { useState } from 'react';
import { Segments } from '../../../../shared/components/Choosers';
import { Screen } from '../../../../shared/components/Screen';
import { thisMonth } from '../../../../shared/dates';
import { FamilyReport } from './FamilyReport';
import { MonthReport } from './MonthReport';
import { SixMonthsReport } from './SixMonthsReport';
import { TripsReport } from './TripsReport';
import { WhereItWentReport } from './WhereItWentReport';

type Report = 'month' | 'whereItWent' | 'sixMonths' | 'family' | 'trips';

const REPORTS: [Report, string][] = [
  ['month', 'Month'],
  ['whereItWent', 'Where it went'],
  ['sixMonths', '6 months'],
  ['family', 'Family'],
  ['trips', 'Trips'],
];

export function ReportsScreen() {
  const [report, setReport] = useState<Report>('month');
  // Shared, so moving between reports stays on the same month.
  const [month, setMonth] = useState(thisMonth());

  function showMonth(month: string) {
    setMonth(month);
    setReport('month');
  }

  return (
    <Screen title="Reports">
      <Segments label="Report" options={REPORTS} value={report} onChange={setReport} />
      <div className="report">
        {report === 'month' && <MonthReport month={month} onMonthChange={setMonth} />}
        {report === 'whereItWent' && <WhereItWentReport month={month} onMonthChange={setMonth} />}
        {report === 'sixMonths' && <SixMonthsReport lastMonth={month} onOpenMonth={showMonth} />}
        {report === 'family' && <FamilyReport />}
        {report === 'trips' && <TripsReport />}
      </div>
    </Screen>
  );
}
