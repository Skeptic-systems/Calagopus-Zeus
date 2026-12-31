import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { httpErrorToHuman } from '@/api/axios.ts';
import AdminContentContainer from '@/elements/containers/AdminContentContainer.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { setPanelAppearance } from '../../lib/look.ts';
import { setPanelPictures } from '../../lib/pictures.ts';
import translations from '../../translations.ts';
import { type AppearanceSettings, getAppearance, toPanel, updateAppearance } from './api.ts';
import CssTab from './CssTab.tsx';
import DefaultsTab from './DefaultsTab.tsx';
import EggsTab from './EggsTab.tsx';
import SignInTab from './SignInTab.tsx';
import '../../../../../../core/frontend/ui/ui.css';
import '../appearance.css';

export interface TabProps {
  settings: AppearanceSettings;
  change: (patch: Partial<AppearanceSettings>) => void;
  readOnly: boolean;
  personalLooks: number;
}

const TABS = [
  { id: 'theme', label: 'admin.tabTheme', text: 'admin.text', Tab: DefaultsTab },
  { id: 'eggs', label: 'admin.tabEggs', text: 'admin.eggsText', Tab: EggsTab },
  { id: 'sign-in', label: 'admin.tabSignIn', text: 'admin.signInText', Tab: SignInTab },
  { id: 'css', label: 'admin.tabCss', text: 'admin.cssText', Tab: CssTab },
] as const;

export const APPEARANCE_QUERY = ['zeus', 'appearance'];

export default function AdminPage() {
  const z = translations.useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const canUpdate = useAdminCan('zeus-appearance.update');
  const [params, setParams] = useSearchParams();
  const { data, error } = useQuery({ queryKey: APPEARANCE_QUERY, queryFn: getAppearance });

  // Nothing here until something is changed, so a refetch cannot overwrite what somebody typed.
  const [changes, setChanges] = useState<Partial<AppearanceSettings>>({});
  const [saving, setSaving] = useState(false);

  const settings = useMemo(() => data && { ...data.appearance, ...changes }, [data, changes]);
  const dirty = useMemo(
    () => !!data && !!settings && JSON.stringify(settings) !== JSON.stringify(data.appearance),
    [data, settings],
  );
  const { id: active, text, Tab } = TABS.find((entry) => entry.id === params.get('tab')) ?? TABS[0];

  const publish = async () => {
    if (!settings || !data) return;
    setSaving(true);
    try {
      const appearance = await updateAppearance(settings);
      queryClient.setQueryData(APPEARANCE_QUERY, { ...data, appearance });
      setChanges({});
      const version = `published-${Date.now()}`;
      setPanelPictures(version, appearance.pictures);
      setPanelAppearance(toPanel(appearance, version));
      addToast(z.t('admin.published', {}), 'success');
    } catch (err) {
      addToast(httpErrorToHuman(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminContentContainer
      title={z.t('admin.title', {})}
      subtitle={z.t(text, {})}
      contentRight={
        canUpdate && (
          <div className='zx zx-actions'>
            <button type='button' className='zx-button' disabled={!dirty || saving} onClick={() => setChanges({})}>
              {z.t('admin.discard', {})}
            </button>
            <button
              type='button'
              className='zx-button zx-button-main'
              disabled={!dirty || saving}
              onClick={() => void publish()}
            >
              {z.t('admin.publish', {})}
            </button>
          </div>
        )
      }
    >
      <div className='zx zx-admin'>
        <nav className='zx-tabs'>
          {TABS.map((entry) => (
            <button
              key={entry.id}
              type='button'
              aria-current={entry.id === active ? 'page' : undefined}
              onClick={() => setParams({ tab: entry.id }, { replace: true })}
            >
              <i className='zx-diamond' aria-hidden='true' />
              {z.t(entry.label, {})}
            </button>
          ))}
        </nav>
        {!canUpdate && <p className='zx-hint'>{z.t('admin.onlyRead', {})}</p>}
        {settings ? (
          <Tab
            settings={settings}
            change={(patch) => setChanges((before) => ({ ...before, ...patch }))}
            readOnly={!canUpdate}
            personalLooks={data?.personalLooks ?? 0}
          />
        ) : error ? (
          <p className='zx-hint'>{httpErrorToHuman(error)}</p>
        ) : (
          <Spinner.Centered />
        )}
      </div>
    </AdminContentContainer>
  );
}
