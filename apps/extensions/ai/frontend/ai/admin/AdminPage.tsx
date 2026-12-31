import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import AdminContentContainer from '@/elements/containers/AdminContentContainer.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import translations from '../../translations.ts';
import { type AiSettings, type Overview, problem, queries, updateSettings } from '../api.ts';
import ConnectionTab from './ConnectionTab.tsx';
import DocumentsTab from './DocumentsTab.tsx';
import LogTab from './LogTab.tsx';
import SettingsTab from './SettingsTab.tsx';
import { useOverview } from './useOverview.ts';
import '../../../../../../core/frontend/ui/ui.css';
import '../ai.css';

const TABS = [
  { id: 'connection', label: 'ai.admin.tabConnection', text: 'ai.admin.connectionText' },
  { id: 'settings', label: 'ai.admin.tabSettings', text: 'ai.admin.settingsText' },
  { id: 'instructions', label: 'ai.admin.tabInstructions', text: 'ai.admin.instructionsText' },
  { id: 'log', label: 'ai.admin.tabLog', text: 'ai.admin.logText' },
] as const;

export default function AdminPage() {
  const z = translations.useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const canUpdate = useAdminCan('zeus-ai.update');
  const [params, setParams] = useSearchParams();
  const { data, error } = useOverview();
  const [changes, setChanges] = useState<Partial<AiSettings>>({});
  const [saving, setSaving] = useState(false);

  const settings = useMemo(() => data && { ...data.settings, ...changes }, [data, changes]);
  const dirty = !!data && JSON.stringify(settings) !== JSON.stringify(data.settings);

  // Until everything is set up the connection is what matters, afterwards it is the settings.
  const ready = !!data?.bridge?.codex.version && data.bridge.login.connected;
  const tab = TABS.find((entry) => entry.id === params.get('tab')) ?? TABS[ready ? 1 : 0];

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const saved = await updateSettings(settings);
      queryClient.setQueryData<Overview>(queries.admin, (before) => before && { ...before, settings: saved });
      setChanges({});
      void queryClient.invalidateQueries({ queryKey: queries.status });
      addToast(z.t('ai.admin.saved', {}), 'success');
    } catch (err) {
      addToast(problem(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const content = () => {
    if (!data || !settings) return error ? <p className='zx-hint'>{problem(error)}</p> : <Spinner.Centered />;
    switch (tab.id) {
      case 'connection':
        return <ConnectionTab overview={data} readOnly={!canUpdate} />;
      case 'settings':
        return (
          <SettingsTab
            settings={settings}
            bridge={data.bridge}
            readOnly={!canUpdate}
            change={(patch) => setChanges((before) => ({ ...before, ...patch }))}
          />
        );
      case 'instructions':
        return <DocumentsTab available={!!data.bridge} readOnly={!canUpdate} />;
      case 'log':
        return <LogTab available={!!data.bridge} />;
    }
  };

  return (
    <AdminContentContainer
      title={z.t('ai.nav', {})}
      subtitle={z.t(tab.text, {})}
      contentRight={
        canUpdate &&
        (tab.id === 'settings' || dirty) && (
          <div className='zx zx-actions'>
            <button type='button' className='zx-button' disabled={!dirty || saving} onClick={() => setChanges({})}>
              {z.t('ai.admin.discard', {})}
            </button>
            <button
              type='button'
              className='zx-button zx-button-main'
              disabled={!dirty || saving}
              onClick={() => void save()}
            >
              {z.t('ai.admin.save', {})}
            </button>
          </div>
        )
      }
    >
      <div className='zx za-admin'>
        <nav className='zx-tabs'>
          {TABS.map((entry) => (
            <button
              key={entry.id}
              type='button'
              aria-current={entry === tab ? 'page' : undefined}
              onClick={() => setParams({ tab: entry.id }, { replace: true })}
            >
              <i className='zx-diamond' aria-hidden='true' />
              {z.t(entry.label, {})}
            </button>
          ))}
        </nav>
        {!canUpdate && <p className='zx-hint'>{z.t('admin.onlyRead', {})}</p>}
        {content()}
      </div>
    </AdminContentContainer>
  );
}
