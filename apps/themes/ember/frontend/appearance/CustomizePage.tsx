import { faLock } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import Switch from '@/elements/input/Switch.tsx';
import { resolveString } from '@/lib/lazy.ts';
import { useUserSettingScope } from '@/lib/userSettings.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import Choice from '../../../../../core/frontend/ui/Choice.tsx';
import {
  LOOK_FIELDS,
  LOOK_KEY,
  type Look,
  type LookField,
  resetLook,
  type SaveScope,
  saveLook,
  savePersonalPicture,
  useLook,
  usePanelAppearance,
  usePersonalPicture,
} from '../lib/look.ts';
import { usePanelPicture } from '../lib/pictures.ts';
import { getTheme, getThemes, STOCK_THEME } from '../lib/themes.ts';
import { HeroCanvas } from '../scenes/ui/index.tsx';
import translations from '../translations.ts';
import ColorField from './controls/ColorField.tsx';
import { ACCENTS, OPTIONS, type OptionField } from './controls/fields.ts';
import HeroPicker from './controls/HeroPicker.tsx';
import Preview, { type PreviewPage } from './preview/Preview.tsx';
import '../../../../../core/frontend/ui/ui.css';
import './appearance.css';

const same = (a: Look, b: Look) => LOOK_FIELDS.every((field) => a[field] === b[field]);

export default function CustomizePage() {
  const z = translations.useTranslations();
  const { addToast } = useToast();
  const panel = usePanelAppearance();
  const saved = useLook();
  const savedPicture = usePersonalPicture();
  const panelPicture = usePanelPicture('hero');
  const savedScope = useUserSettingScope(LOOK_KEY);
  const [params] = useSearchParams();

  // Only what was changed on this page. Everything else keeps following the saved look.
  const [changes, setChanges] = useState<Partial<Look>>({});
  const [newPicture, setNewPicture] = useState<string | null>(null);
  const [newScope, setNewScope] = useState<SaveScope | null>(null);
  const [page, setPage] = useState<PreviewPage>('dashboard');

  const look = useMemo(() => ({ ...saved, ...changes }), [saved, changes]);
  const picture = newPicture ?? savedPicture;
  const scope = newScope ?? savedScope;
  const dirty = !same(look, saved) || newPicture !== null || scope !== savedScope;
  const theme = getTheme(look.theme);

  const locked = (field: LookField) => panel.locked.includes(field);
  const shown = (field: LookField) => theme?.supports.includes(field) ?? false;
  const set = (patch: Partial<Look>) => setChanges((before) => ({ ...before, ...patch }));

  const focusPart = useCallback((part: string) => {
    const field = document.getElementById(`zeus-field-${part}`);
    if (!field) return;
    field.scrollIntoView({ block: 'center', behavior: 'smooth' });
    field.dataset.flash = '';
    setTimeout(() => delete field.dataset.flash, 1200);
    field.querySelector<HTMLElement>('input:checked, button, input')?.focus({ preventScroll: true });
  }, []);

  const part = params.get('part');
  useEffect(() => {
    if (part) focusPart(part);
  }, [part, focusPart]);

  const message = useMemo(() => ({ look, picture: picture || panelPicture }), [look, picture, panelPicture]);

  const clear = () => {
    setChanges({});
    setNewPicture(null);
    setNewScope(null);
  };
  const save = () => {
    saveLook(look, scope);
    if (newPicture !== null) savePersonalPicture(newPicture, scope);
    clear();
    addToast(z.t('customize.saved', {}), 'success');
  };
  const reset = () => {
    resetLook();
    clear();
    addToast(z.t('customize.wasReset', {}), 'success');
  };

  const optionField = (field: OptionField, label: string) => {
    if (!shown(field)) return null;
    const options = OPTIONS[field].map(([value, key]) => ({ value: value as string, label: z.t(key, {}) }));
    const current = options.find((option) => option.value === look[field])?.label ?? look[field];
    return (
      <div className='zx-field' id={`zeus-field-${field}`}>
        {locked(field) ? (
          <Locked label={label} value={current} />
        ) : (
          <>
            <h3>{label}</h3>
            <Choice label={label} value={look[field]} options={options} onChange={(value) => set({ [field]: value })} />
          </>
        )}
      </div>
    );
  };

  const switchField = (field: 'motion' | 'tint', label: string, text: string) =>
    shown(field) && (
      <div className='zx-field' id={`zeus-field-${field}`}>
        {locked(field) ? (
          <Locked label={label} value={z.t(look[field] ? 'look.on' : 'look.off', {})} />
        ) : (
          <label className='zx-switch'>
            <span>
              <h3>{label}</h3>
              <p>{text}</p>
            </span>
            <Switch checked={look[field]} onChange={(event) => set({ [field]: event.currentTarget.checked })} />
          </label>
        )}
      </div>
    );

  const themes = [
    ...getThemes().map((entry) => ({ value: entry.id, label: resolveString(entry.label) })),
    { value: STOCK_THEME, label: z.t('theme.stock', {}) },
  ];

  return (
    <AccountContentContainer title={z.t('customize.title', {})} hideTitleComponent>
      <div className='zx zx-customize'>
        <div className='zx-panel'>
          <div className='zx-fields'>
            <header>
              <h1>{z.t('customize.title', {})}</h1>
              <p>{z.t(panel.locked.length === LOOK_FIELDS.length ? 'customize.allLocked' : 'customize.text', {})}</p>
            </header>

            <div className='zx-field' id='zeus-field-theme'>
              {locked('theme') ? (
                <Locked
                  label={z.t('look.theme', {})}
                  value={themes.find((entry) => entry.value === look.theme)?.label ?? look.theme}
                />
              ) : (
                <>
                  <h3>{z.t('look.theme', {})}</h3>
                  <Choice
                    label={z.t('look.theme', {})}
                    value={theme?.id ?? STOCK_THEME}
                    options={themes}
                    onChange={(value) => set({ theme: value })}
                  />
                  <p>{theme ? resolveString(theme.description) : z.t('theme.stockText', {})}</p>
                </>
              )}
            </div>

            {shown('accent') && (
              <div className='zx-field' id='zeus-field-accent'>
                {locked('accent') ? (
                  <Locked label={z.t('look.accent', {})} value={look.accent} />
                ) : (
                  <>
                    <h3>{z.t('look.accent', {})}</h3>
                    <div className='zx-accents'>
                      {ACCENTS.map(([name, color]) => (
                        <button
                          key={name}
                          type='button'
                          aria-pressed={look.accent.toUpperCase() === color}
                          onClick={() => set({ accent: color })}
                        >
                          <span>
                            <HeroCanvas id='ribbon' tone={color} pixel={0.5} />
                          </span>
                          {name}
                        </button>
                      ))}
                    </div>
                    <ColorField value={look.accent} onChange={(accent) => set({ accent })} />
                  </>
                )}
              </div>
            )}

            {optionField('background', z.t('look.background', {}))}

            {shown('hero') && (
              <div className='zx-field' id='zeus-field-hero'>
                {locked('hero') ? (
                  <Locked label={z.t('look.hero', {})} value={look.hero} />
                ) : (
                  <>
                    <h3>{z.t('look.hero', {})}</h3>
                    <p>{z.t('look.heroUpload', {})}</p>
                    <HeroPicker
                      value={look.hero}
                      tone={look.accent}
                      picture={picture || (panelPicture ?? '')}
                      onChange={(hero, next) => {
                        set({ hero });
                        if (next) setNewPicture(next);
                      }}
                    />
                  </>
                )}
              </div>
            )}

            {optionField('cards', z.t('look.cards', {}))}
            <div className='zx-pair'>
              {optionField('corners', z.t('look.corners', {}))}
              {optionField('spacing', z.t('look.spacing', {}))}
            </div>
            {switchField('motion', z.t('look.motion', {}), z.t('look.motionText', {}))}
            {switchField('tint', z.t('look.tint', {}), z.t('look.tintText', {}))}
            {optionField('navigation', z.t('look.navigation', {}))}
          </div>

          <footer>
            <div>
              <span>{z.t('customize.saveFor', {})}</span>
              <Choice
                label={z.t('customize.saveFor', {})}
                value={scope}
                options={[
                  { value: 'account', label: z.t('customize.account', {}) },
                  { value: 'device', label: z.t('customize.device', {}) },
                ]}
                onChange={(value) => setNewScope(value as SaveScope)}
              />
            </div>
            <div>
              <button type='button' className='zx-button' onClick={reset}>
                {z.t('customize.reset', {})}
              </button>
              <button type='button' className='zx-button zx-button-main' disabled={!dirty} onClick={save}>
                {z.t('customize.save', {})}
              </button>
            </div>
          </footer>
        </div>

        <Preview
          message={message}
          pages={['dashboard', 'server']}
          page={page}
          onPage={setPage}
          onPart={focusPart}
          badge={dirty && <span className='zx-badge'>{z.t('customize.unsaved', {})}</span>}
        />
      </div>
    </AccountContentContainer>
  );
}

function Locked({ label, value }: { label: string; value: string }) {
  const z = translations.useTranslations();
  return (
    <div className='zx-switch'>
      <span>
        <h3>{label}</h3>
        <p>{z.t('look.locked', { value })}</p>
      </span>
      <FontAwesomeIcon icon={faLock} />
    </div>
  );
}
