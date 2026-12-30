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
