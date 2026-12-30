import { useId, type ReactNode } from 'react';

interface FieldProps {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
}

interface TextFieldProps extends FieldProps {
  placeholder?: string;
  maxLength?: number;
  /** Words to offer while typing. */
  suggestions?: string[];
}

export function TextField({ suggestions, maxLength = 200, ...props }: TextFieldProps) {
  const listId = useId();
  return (
    <label className="field">
      {props.label}
      <input
        value={props.value}
        placeholder={props.placeholder}
        maxLength={maxLength}
        list={suggestions && listId}
        onChange={(event) => props.onChange(event.target.value)}
      />
      {suggestions && (
        <datalist id={listId}>
          {suggestions.map((word) => (
            <option key={word} value={word} />
          ))}
        </datalist>
      )}
      {props.hint && <small>{props.hint}</small>}
    </label>
  );
}

interface AmountFieldProps extends FieldProps {
  placeholder?: string;
  /** The main amount of a form: large, and ready to type in. */
  isMain?: boolean;
}

/** Stays as typed text; forms turn it into a number when they are saved. */
export const AmountField = ({ isMain, ...props }: AmountFieldProps) => (
  <label className={isMain ? 'field large' : 'field'}>
    {props.label}
    <input
      inputMode="decimal"
      maxLength={20}
      data-focus-first={isMain}
      value={props.value}
      placeholder={props.placeholder}
      onChange={(event) => props.onChange(event.target.value)}
    />
    {props.hint && <small>{props.hint}</small>}
  </label>
);

export const DateField = (props: FieldProps) => (
  <label className="field">
    {props.label}
    <input
      type="date"
      value={props.value}
      onChange={(event) => props.onChange(event.target.value)}
    />
  </label>
);

interface SelectFieldProps<Value extends string> {
  label: string;
  /** Plain words, or a value with the name to show for it. */
  options: readonly (Value | readonly [value: Value, name: string])[];
  value: Value;
  onChange: (value: Value) => void;
}

export const SelectField = <Value extends string>(props: SelectFieldProps<Value>) => (
  <label className="field">
    {props.label}
    <select value={props.value} onChange={(event) => props.onChange(event.target.value as Value)}>
      {props.options.map((option) => {
        const [value, name] = typeof option === 'string' ? [option, option] : option;
        return (
          <option key={value} value={value}>
            {name}
          </option>
        );
      })}
    </select>
  </label>
);

export const SideBySide = ({ children }: { children: ReactNode }) => (
  <div className="side-by-side">{children}</div>
);
