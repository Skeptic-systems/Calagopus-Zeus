import { faEye, faEyeSlash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import Switch from '@/elements/input/Switch.tsx';
import type { Field, FieldValue } from '../api.ts';
import translations from '../../../translations.ts';
import { useLabel } from '../words.ts';

interface FieldInputProps {
  field: Field;
  value: FieldValue | null;
  disabled: boolean;
  onChange: (value: FieldValue) => void;
}

/** Stands for a value that is not in the list. */
const OWN = '\u0000';

/** What a setting is without a value: the default of the game. */
export const shown = (field: Field, value: FieldValue | null) => value ?? field.default ?? '';

export default function FieldInput({ field, value, disabled, onChange }: FieldInputProps) {
  const z = translations.useTranslations();
  const label = useLabel();
  const [own, setOwn] = useState(false);
  const [visible, setVisible] = useState(false);
  const name = label(field.label);
  const now = shown(field, value);
  const text = Array.isArray(now) ? now.join('\n') : now;
  const common = { 'aria-label': name, disabled };
  const plain = { ...common, className: 'zx-input', value: value === null ? '' : text, placeholder: field.default };

  switch (field.type) {
    case 'switch': {
      const [off, on] = field.bools ?? ['false', 'true'];
      const checked = text.toLowerCase() === on.toLowerCase();
      return (
        <label className='zx-toggle'>
          <Switch
            {...common}
            checked={checked}
            onChange={(event) => onChange(event.currentTarget.checked ? on : off)}
          />
          <span>{z.t(checked ? 'look.on' : 'look.off', {})}</span>
        </label>
      );
    }
    case 'select': {
      const options = field.options ?? [];
      const known = options.some(([option]) => option === text);
      const custom = field.free && (own || !known);
      return (
        <>
          <select
            {...common}
            className='zx-input'
            value={custom ? OWN : text}
            onChange={(event) => {
              const picked = event.target.value;
              setOwn(picked === OWN);
              if (picked !== OWN) onChange(picked);
            }}
          >
            {/* What is in the file stays visible, also when it is not a known choice. */}
            {!known && !field.free && <option value={text}>{text || '–'}</option>}
            {options.map(([option, english = option, german = english]) => (
              <option key={option} value={option}>
                {label([english, german])}
              </option>
            ))}
            {field.free && <option value={OWN}>{z.t('olympia.settings.other', {})}</option>}
          </select>
          {custom && <input {...plain} type='text' onChange={(event) => onChange(event.target.value)} />}
        </>
      );
    }
    case 'number':
      return (
        <span className='zg-unit'>
          <input
            {...plain}
            type='number'
            step='any'
            min={field.min}
            max={field.max}
            onChange={(event) => onChange(event.target.value)}
          />
          {field.unit && <span>{label(field.unit)}</span>}
        </span>
      );
    case 'password':
      return (
        <span className='zg-secret'>
          <input
            {...plain}
            type={visible ? 'text' : 'password'}
            autoComplete='new-password'
            onChange={(event) => onChange(event.target.value)}
          />
          <button
            type='button'
            className='zx-link'
            aria-label={z.t(visible ? 'olympia.settings.hide' : 'olympia.settings.show', {})}
            onClick={() => setVisible(!visible)}
          >
            <FontAwesomeIcon icon={visible ? faEyeSlash : faEye} />
          </button>
        </span>
      );
    case 'list':
      return (
        <textarea
          {...plain}
          rows={4}
          placeholder={z.t('olympia.settings.perLine', {})}
          onChange={(event) => onChange(event.target.value.split('\n'))}
        />
      );
    case 'text':
      if (field.lines && field.lines > 1)
        return <textarea {...plain} rows={field.lines} onChange={(event) => onChange(event.target.value)} />;
      return (
        <span className='zg-unit'>
          <input {...plain} type='text' onChange={(event) => onChange(event.target.value)} />
          {field.unit && <span>{label(field.unit)}</span>}
        </span>
      );
  }
}
