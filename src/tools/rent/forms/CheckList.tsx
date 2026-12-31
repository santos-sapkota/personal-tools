import { CheckField } from './CheckField';

interface Props {
  label: string;
  options: { id: string; name: string }[];
  /** The ids that are ticked. */
  value: string[];
  onChange: (ids: string[]) => void;
}

/** Tick any number of things. */
export const CheckList = ({ label, options, value, onChange }: Props) => (
  <fieldset className="check-list">
    <legend>{label}</legend>
    {options.map(({ id, name }) => (
      <CheckField
        key={id}
        label={name}
        checked={value.includes(id)}
        onChange={(checked) =>
          onChange(checked ? [...value, id] : value.filter((other) => other !== id))
        }
      />
    ))}
  </fieldset>
);
