import { AmountField, SelectField, SideBySide } from '../../../shared/components/Fields';
import { FormError } from '../../../shared/components/FormDialog';
import { NEPALI_MONTHS, type NepaliMonth } from '../../../shared/nepaliDates';

/** A month while it is being typed, with the year as text. */
export interface MonthDraft {
  year: string;
  month: string;
}

export const monthDraft = (month: NepaliMonth): MonthDraft => ({
  year: month.slice(0, 4),
  month: month.slice(5),
});

export function readMonth({ year, month }: MonthDraft): NepaliMonth {
  if (!/^20[789]\d$/.test(year.trim())) throw new FormError('Enter a Nepali year, such as 2083.');
  return `${year.trim()}-${month}`;
}

interface Props {
  label: string;
  value: MonthDraft;
  onChange: (value: MonthDraft) => void;
}

export const MonthField = ({ label, value, onChange }: Props) => (
  <SideBySide>
    <SelectField
      label={label}
      value={value.month}
      onChange={(month) => onChange({ ...value, month })}
      options={NEPALI_MONTHS.map(
        ({ number, name }) => [String(number).padStart(2, '0'), name] as const,
      )}
    />
    <AmountField
      label="Year"
      value={value.year}
      onChange={(year) => onChange({ ...value, year })}
    />
  </SideBySide>
);
