import { type ReactNode, useId } from 'react';

interface SegmentedProps<T extends string> {
  label: string;
  /** Null leaves every option unselected. */
  value: T | null;
  options: readonly { value: T; label: string; detail?: ReactNode }[];
  onChange(value: T): void;
}

/** A row of mutually exclusive choices, built on radio buttons for keyboard and screen readers. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: SegmentedProps<T>) {
  const name = useId();
  return (
    <fieldset className="segmented">
      <legend>{label}</legend>
      <div className="segmented-options">
        {options.map((option) => (
          <label key={option.value}>
            <input
              type="radio"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span>
              <strong>{option.label}</strong>
              {option.detail && <small>{option.detail}</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
