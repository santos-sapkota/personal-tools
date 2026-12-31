import { NEPALI_MONTHS } from '../../../shared/nepaliDates';

interface Props {
  label: string;
  /** From 1 for Baisakh to 12 for Chaitra. */
  value: number[];
  onChange: (months: number[]) => void;
}

/** Buttons for choosing any of the twelve months. */
export function MonthChoices({ label, value, onChange }: Props) {
  const toggle = (month: number) =>
    onChange(
      value.includes(month)
        ? value.filter((other) => other !== month)
        : [...value, month].sort((a, b) => a - b),
    );
  return (
    <fieldset className="month-choices">
      <legend>{label}</legend>
      {NEPALI_MONTHS.map(({ number, name }) => (
        <button
          key={number}
          type="button"
          aria-pressed={value.includes(number)}
          onClick={() => toggle(number)}
        >
          {name}
        </button>
      ))}
    </fieldset>
  );
}
