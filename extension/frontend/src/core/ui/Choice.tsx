import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useId } from 'react';

export interface ChoiceOption {
  value: string;
  label: string;
  icon?: IconDefinition;
}

interface ChoiceProps {
  label: string;
  value: string;
  options: readonly ChoiceOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
}

/** A few options side by side. Real radio buttons, so arrow keys and screen readers work. */
export default function Choice({ label, value, options, onChange, disabled }: ChoiceProps) {
  const name = useId();
  return (
    <div className='zx-choice' role='radiogroup' aria-label={label}>
      {options.map((option) => (
        <label key={option.value} title={option.icon && option.label}>
          <input
            type='radio'
            name={name}
            value={option.value}
            checked={option.value === value}
            disabled={disabled}
            aria-label={option.icon && option.label}
            onChange={() => onChange(option.value)}
          />
          <span>{option.icon ? <FontAwesomeIcon icon={option.icon} /> : option.label}</span>
        </label>
      ))}
    </div>
  );
}
