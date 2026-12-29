import type { TabProps } from './AdminPage.tsx';
import translations from '../../../translations.ts';

export default function CssTab({ settings, change, readOnly }: TabProps) {
  const z = translations.useTranslations();
  return (
    <section className='zx-card zx-form'>
      <label>
        <h3>{z.t('css.label', {})}</h3>
        <p>{z.t('css.text', {})}</p>
        <textarea
          className='zx-input zx-code'
          rows={24}
          maxLength={65536}
          spellCheck={false}
          value={settings.customCss}
          readOnly={readOnly}
          onChange={(event) => change({ customCss: event.target.value })}
        />
      </label>
    </section>
  );
}
