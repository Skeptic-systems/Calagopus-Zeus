import { useMemo } from 'react';
import { useGlobalStore } from '@/stores/global.ts';
import type { TabProps } from './AdminPage.tsx';
import translations from '../../../translations.ts';
import HeroPicker from '../controls/HeroPicker.tsx';
import Preview from '../preview/Preview.tsx';
import { toPanel } from './api.ts';

export default function SignInTab({ settings, change, readOnly }: TabProps) {
  const z = translations.useTranslations();
  const appName = useGlobalStore((state) => state.settings.app.name);
  const { signIn, pictures, defaults } = settings;
  const set = (patch: Partial<typeof signIn>) => ({ signIn: { ...signIn, ...patch } });

  const message = useMemo(
    () => ({ look: defaults, picture: null, panel: toPanel(settings, 'preview'), pictures }),
    [defaults, pictures, settings],
  );

  return (
    <div className='zx-columns'>
      <section className='zx-card zx-form'>
        <div>
          <h3>{z.t('signIn.picture', {})}</h3>
          <HeroPicker
            value={signIn.hero}
            tone={defaults.accent}
            picture={pictures['sign-in'] ?? ''}
            disabled={readOnly}
            onChange={(hero, picture) =>
              change({ ...set({ hero }), ...(picture && { pictures: { ...pictures, 'sign-in': picture } }) })
            }
          />
        </div>
        <label>
          <h3>{z.t('signIn.title', {})}</h3>
          <p>{z.t('signIn.titleText', {})}</p>
          <input
            type='text'
            className='zx-input'
            maxLength={80}
            value={signIn.title}
            placeholder={appName}
            disabled={readOnly}
            onChange={(event) => change(set({ title: event.target.value }))}
          />
        </label>
        <label>
          <h3>{z.t('signIn.text', {})}</h3>
          <textarea
            className='zx-input'
            maxLength={240}
            rows={4}
            value={signIn.text}
            disabled={readOnly}
            onChange={(event) => change(set({ text: event.target.value }))}
          />
        </label>
      </section>
      <div className='zx-side'>
        <Preview message={message} pages={['sign-in']} page='sign-in' onPage={() => {}} />
      </div>
    </div>
  );
}
