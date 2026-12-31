import { useState } from 'react';

interface SegmentsProps<Value extends string> {
  label: string;
  options: [value: Value, name: string][];
  value: Value;
  onChange: (value: Value) => void;
}

/** A row of buttons for choosing one of a few. */
export function Segments<Value extends string>(props: SegmentsProps<Value>) {
  return (
    <div className="segments" role="group" aria-label={props.label}>
      {props.options.map(([value, name]) => (
        <button
          key={value}
          type="button"
          aria-pressed={value === props.value}
          onClick={() => props.onChange(value)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

interface StepperProps {
  label: string;
  /** What one step is, for screen readers: "month" or "year". */
  unit: string;
  onStep: (step: 1 | -1) => void;
}

/** ‹ December 2026 › */
export const Stepper = ({ label, unit, onStep }: StepperProps) => (
  <div className="stepper">
    <button aria-label={`Previous ${unit}`} onClick={() => onStep(-1)}>
      ‹
    </button>
    <b>{label}</b>
    <button aria-label={`Next ${unit}`} onClick={() => onStep(1)}>
      ›
    </button>
  </div>
);

interface ChipsProps {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
  /** How many show before "More". */
  shownAtFirst: number;
}

/** Choices to tap, for when a list would hide them. Put the likeliest first. */
export function Chips({ label, options, value, onChange, shownAtFirst }: ChipsProps) {
  const [showsAll, setShowsAll] = useState(options.length <= shownAtFirst + 1);
  const shown = options.filter((name, index) => showsAll || index < shownAtFirst || name === value);
  return (
    <div className="field" role="group" aria-label={label}>
      {label}
      <div className="chips">
        {shown.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === value}
            onClick={() => onChange(name)}
          >
            {name}
          </button>
        ))}
        {!showsAll && (
          <button type="button" className="link" onClick={() => setShowsAll(true)}>
            More…
          </button>
        )}
      </div>
    </div>
  );
}
