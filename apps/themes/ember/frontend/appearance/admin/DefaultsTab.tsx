import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useMemo, useState } from 'react';
import Switch from '@/elements/input/Switch.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import { resolveString } from '@/lib/lazy.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import type { TabProps } from './AdminPage.tsx';
import Choice from '../../../../../../core/frontend/ui/Choice.tsx';
import { type Look, type LookField, setPanelAppearance, useAppearanceStore } from '../../lib/look.ts';
import { getTheme, getThemes, STOCK_THEME } from '../../lib/themes.ts';
import translations from '../../translations.ts';
import ColorField from '../controls/ColorField.tsx';
import { ACCENTS, OPTIONS, type OptionField } from '../controls/fields.ts';
import HeroPicker from '../controls/HeroPicker.tsx';
import Swatches from '../controls/Swatches.tsx';
import Preview, { type PreviewPage } from '../preview/Preview.tsx';
import { APPEARANCE_QUERY } from './AdminPage.tsx';
import { resetPersonalLooks, toPanel } from './api.ts';

export default function DefaultsTab({ settings, change, readOnly, personalLooks }: TabProps) {
  const z = translations.useTranslations();
  const [page, setPage] = useState<PreviewPage>('dashboard');
  const { defaults, locked, pictures } = settings;
  const theme = getTheme(defaults.theme);

  const set = (patch: Partial<Look>) => change({ defaults: { ...defaults, ...patch } });
  const setLocked = (field: LookField, lock: boolean) =>
    change({ locked: lock ? [...locked, field].sort() : locked.filter((other) => other !== field) });

  const message = useMemo(
    () => ({ look: defaults, picture: pictures.hero ?? null, panel: toPanel(settings, 'preview'), pictures }),
    [defaults, pictures, settings],
  );

  const row = (field: LookField, label: string, text: string, control: ReactNode) => {
    if (field !== 'theme' && !theme?.supports.includes(field)) return null;
    const open = !locked.includes(field);
    return (
      <div className='zx-row' key={field}>
        <div>
          <h3>{label}</h3>
          <p>{text}</p>
        </div>
        <div className='zx-row-control'>{control}</div>
        <label className='zx-row-lock'>
          <span>{z.t(open ? 'admin.yes' : 'admin.locked', {})}</span>
          <Switch
            checked={open}
            disabled={readOnly}
            aria-label={`${label}: ${z.t('admin.usersCan', {})}`}
            onChange={(event) => setLocked(field, !event.currentTarget.checked)}
          />
        </label>
      </div>
    );
  };

  const options = (field: OptionField, label: string, text: string) =>
    row(
      field,
      label,
      text,
      <Choice
        label={label}
        value={defaults[field]}
        disabled={readOnly}
        options={OPTIONS[field].map(([value, key]) => ({ value, label: z.t(key, {}) }))}
        onChange={(value) => set({ [field]: value })}
      />,
    );

  const toggle = (field: 'motion' | 'tint', label: string, text: string) =>
    row(
      field,
      label,
      text,
      <label className='zx-toggle'>
        <Switch
          checked={defaults[field]}
          disabled={readOnly}
          aria-label={label}
          onChange={(event) => set({ [field]: event.currentTarget.checked })}
        />
        <span>{z.t(defaults[field] ? 'look.on' : 'look.off', {})}</span>
      </label>,
    );

  return (
    <div className='zx-columns'>
      <section className='zx-card zx-rows'>
        <header className='zx-row'>
          <span>{z.t('admin.setting', {})}</span>
          <span>{z.t('admin.panelDefault', {})}</span>
          <span>{z.t('admin.usersCan', {})}</span>
        </header>

        {row(
          'theme',
          z.t('look.theme', {}),
          (theme ? resolveString(theme.description) : z.t('theme.stockText', {})) ?? '',
          <Choice
            label={z.t('look.theme', {})}
            value={theme?.id ?? STOCK_THEME}
            disabled={readOnly}
            options={[
              ...getThemes().map((entry) => ({ value: entry.id, label: resolveString(entry.label) })),
              { value: STOCK_THEME, label: z.t('theme.stock', {}) },
            ]}
            onChange={(value) => set({ theme: value })}
          />,
        )}
        {row(
          'accent',
          z.t('look.accent', {}),
          z.t('look.accentText', {}),
          <>
            <Swatches
              colors={ACCENTS}
              value={defaults.accent}
              disabled={readOnly}
              onChange={(accent) => set({ accent })}
            />
            <ColorField value={defaults.accent} disabled={readOnly} onChange={(accent) => set({ accent })} />
          </>,
        )}
        {options('background', z.t('look.background', {}), z.t('look.backgroundText', {}))}
        {row(
          'hero',
          z.t('look.hero', {}),
          z.t('look.heroText', {}),
          <HeroPicker
            value={defaults.hero}
            tone={defaults.accent}
            picture={pictures.hero ?? ''}
            disabled={readOnly}
            onChange={(hero, picture) =>
              change({
                defaults: { ...defaults, hero },
                ...(picture && { pictures: { ...pictures, hero: picture } }),
              })
            }
          />,
        )}
        <div className='zx-row'>
          <div>
            <h3>{z.t('admin.greeting', {})}</h3>
            <p>{z.t('admin.greetingText', { placeholder: '{name}' })}</p>
          </div>
          <div className='zx-row-control'>
            <input
              type='text'
              className='zx-input'
              maxLength={120}
              value={settings.greeting}
              disabled={readOnly}
              placeholder={z.t('admin.greetingEmpty', {})}
              aria-label={z.t('admin.greeting', {})}
              onChange={(event) => change({ greeting: event.target.value })}
            />
          </div>
        </div>
        <div className='zx-row'>
          <div>
            <h3>Gravatar</h3>
            <p>{z.t('admin.gravatarText', {})}</p>
          </div>
          <div className='zx-row-control'>
            <label className='zx-toggle'>
              <Switch
                checked={settings.gravatar}
                disabled={readOnly}
                aria-label='Gravatar'
                onChange={(event) => change({ gravatar: event.currentTarget.checked })}
              />
              <span>{z.t(settings.gravatar ? 'look.on' : 'look.off', {})}</span>
            </label>
          </div>
        </div>
        {options('navigation', z.t('look.navigation', {}), z.t('look.navigationText', {}))}
        {options('cards', z.t('look.cards', {}), z.t('look.cardsText', {}))}
        {toggle('tint', z.t('look.tint', {}), z.t('look.tintText', {}))}
        {options('corners', z.t('look.corners', {}), z.t('look.cornersText', {}))}
        {options('spacing', z.t('look.spacing', {}), z.t('look.spacingText', {}))}
        {toggle('motion', z.t('look.motion', {}), z.t('look.motionAdmin', {}))}
      </section>

      <div className='zx-side'>
        <Preview
          message={message}
          pages={['dashboard', 'server']}
          page={page}
          onPage={setPage}
          title={z.t('admin.newAccount', {})}
        />
        <PersonalLooks count={personalLooks} readOnly={readOnly} />
      </div>
    </div>
  );
}

function PersonalLooks({ count, readOnly }: { count: number; readOnly: boolean }) {
  const z = translations.useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const [asking, setAsking] = useState(false);
  const users = z.tItem('user', count);

  const reset = async () => {
    const epoch = await resetPersonalLooks();
    setPanelAppearance({ ...useAppearanceStore.getState().panel, epoch });
    await queryClient.invalidateQueries({ queryKey: APPEARANCE_QUERY });
    setAsking(false);
    addToast(z.t('admin.resetDone', {}), 'success');
  };

  return (
    <>
      <section className='zx-card zx-count'>
        <p>
          <b>{users}</b> {z.t('admin.changed', {})}
        </p>
        <p>{z.t('admin.changedText', {})}</p>
      </section>
      <section className='zx-card zx-count'>
        <h3>{z.t('admin.resetTitle', {})}</h3>
        <p>{count > 0 ? z.t('admin.resetText', { users }) : z.t('admin.resetNone', {})}</p>
        <button
          type='button'
          className='zx-button zx-danger'
          disabled={readOnly || count === 0}
          onClick={() => setAsking(true)}
        >
          {z.t('admin.resetButton', {})}
        </button>
      </section>
      <ConfirmationModal
        opened={asking}
        onClose={() => setAsking(false)}
        title={z.t('admin.resetTitle', {})}
        confirm={z.t('admin.resetButton', {})}
        onConfirmed={reset}
      >
        {z.t('admin.resetText', { users })}
      </ConfirmationModal>
    </>
  );
}
