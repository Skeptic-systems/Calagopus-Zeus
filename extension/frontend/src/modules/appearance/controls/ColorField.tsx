import { useState } from 'react';
import translations from '../../../translations.ts';

const COLOR = /^#[0-9a-f]{6}$/i;

interface ColorFieldProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

/** Any colour, typed or picked. The text may be incomplete while typing, only whole colours count. */
export default function ColorField({ value, onChange, disabled }: ColorFieldProps) {
  const z = translations.useTranslations();
  const [text, setText] = useState<string | null>(null);

  return (
    <div className='zx-color'>
      <input
        type='color'
        value={value.toLowerCase()}
        disabled={disabled}
        aria-label={z.t('look.custom', {})}
        onChange={(event) => onChange(event.target.value.toUpperCase())}
      />
      <input
        type='text'
        value={text ?? value.toUpperCase()}
        disabled={disabled}
        maxLength={7}
        spellCheck={false}
        aria-label={z.t('look.custom', {})}
        aria-invalid={text !== null && !COLOR.test(text)}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          if (COLOR.test(next)) onChange(next.toUpperCase());
        }}
        onBlur={() => setText(null)}
      />
      <span>{z.t('look.custom', {})}</span>
    </div>
  );
}
