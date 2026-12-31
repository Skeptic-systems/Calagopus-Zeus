import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import { NavLink } from 'react-router';
import { httpErrorToHuman } from '@/api/axios.ts';
import AdminContentContainer from '@/elements/containers/AdminContentContainer.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import Switch from '@/elements/input/Switch.tsx';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import translations from '../translations.ts';
import {
  getOverview,
  type HypnosOverview,
  type HypnosSettings,
  queryKey,
  setExempt,
  updateSettings,
  type WatchedServer,
  wake,
} from './api.ts';
import { describe } from './words.ts';
import '../../../../../core/frontend/ui/ui.css';
import './hypnos.css';

const SHOWN = 100;

export default function AdminPage() {
  const z = translations.useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const canUpdate = useAdminCan('zeus-hypnos.update');
  const { data, error } = useQuery({ queryKey, queryFn: getOverview, refetchInterval: 30_000 });
  const [changes, setChanges] = useState<Partial<HypnosSettings>>({});
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const query = useDeferredValue(search.trim().toLowerCase());

  const settings = data && { ...data.settings, ...changes };
  const dirty = !!data && JSON.stringify(settings) !== JSON.stringify(data.settings);
  const wrongOrder = !!settings && settings.suspendDays > 0 && settings.suspendDays < settings.stopDays;

  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await work();
      addToast(done, 'success');
    } catch (err) {
      addToast(httpErrorToHuman(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run(
      async () => {
        if (!settings) return;
        const saved = await updateSettings(settings);
        queryClient.setQueryData<HypnosOverview>(queryKey, (before) => before && { ...before, ...saved });
        setChanges({});
      },
      z.t('hypnos.saved', {}),
    );

  const act = (work: Promise<unknown>, done: string) =>
    run(async () => {
      try {
        await work;
      } finally {
        await queryClient.invalidateQueries({ queryKey });
      }
    }, done);

  const toggle = (field: 'enabled' | 'shrink' | 'traffic', label: string, text: string) => (
    <div>
      <label className='zx-switch'>
        <span>
          <h3>{label}</h3>
          <p>{text}</p>
        </span>
        <Switch
          checked={!!settings?.[field]}
          disabled={!canUpdate || busy}
          aria-label={label}
          onChange={(event) => setChanges({ ...changes, [field]: event.currentTarget.checked })}
        />
      </label>
    </div>
  );

  const days = (field: 'stopDays' | 'suspendDays', label: string, text: string) => (
    <div>
      <h3>{label}</h3>
      <p>{text}</p>
      <label className='zh-days'>
        <input
          type='number'
          className='zx-input'
          min={0}
          max={3650}
          value={settings?.[field] ?? 0}
          disabled={!canUpdate || busy}
          aria-label={label}
          onChange={(event) => {
            const value = Math.min(3650, Math.max(0, Math.trunc(+event.target.value || 0)));
            setChanges({ ...changes, [field]: value });
          }}
        />
        <span>{z.t('hypnos.days', {})}</span>
      </label>
    </div>
  );

  const actions = (server: WatchedServer) => {
    if (!canUpdate) return null;
    if (server.asleep) {
      return (
        <button
          type='button'
          className='zx-button'
          disabled={busy}
          onClick={() => void act(wake(server.uuid), z.t('hypnos.woken', { name: server.name }))}
        >
          {z.t('hypnos.wake', {})}
        </button>
      );
    }
    if (server.seen === 'no-game' && !server.exempt) return null;
    return (
      <button
        type='button'
        className='zx-link'
        disabled={busy}
        onClick={() => void act(setExempt(server.uuid, !server.exempt), z.t('hypnos.saved', {}))}
      >
        {z.t(server.exempt ? 'hypnos.include' : 'hypnos.exempt', {})}
      </button>
    );
  };

  const content = () => {
    if (!data || !settings) {
      return error ? <p className='zx-hint'>{httpErrorToHuman(error)}</p> : <Spinner.Centered />;
    }
    const found = data.servers.filter((server) => `${server.name} ${server.node}`.toLowerCase().includes(query));
    // What Hypnos never touches comes last.
    const ignored = (server: WatchedServer) => server.exempt || server.seen === 'no-game';
    const servers = [...found.filter((server) => !ignored(server)), ...found.filter(ignored)];
    return (
      <div className='zx-columns'>
        <section className='zx-card'>
          <header className='zx-card-head'>
            <h2>{z.t('hypnos.servers', {})}</h2>
            <label className='zx-search'>
              <FontAwesomeIcon icon={faMagnifyingGlass} />
              <input
                type='search'
                value={search}
                placeholder={z.t('hypnos.search', {})}
                aria-label={z.t('hypnos.search', {})}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
          </header>
          {servers.slice(0, SHOWN).map((server) => {
            const [now, next] = describe(server, data.settings);
            return (
              <div key={server.uuid} className='zx-row zh-row'>
                <div>
                  <h3>
                    <NavLink to={`/admin/servers/${server.uuid}`}>{server.name}</NavLink>
                  </h3>
                  <p>{server.node}</p>
                </div>
                <div className='zx-row-control'>
                  <span>{now}</span>
                  {next && <p>{next}</p>}
                </div>
                <div className='zh-action'>{actions(server)}</div>
              </div>
            );
          })}
          {servers.length === 0 && <p className='zh-note'>{z.t('hypnos.none', {})}</p>}
          {servers.length > SHOWN && <p className='zh-note'>{z.t('hypnos.more', { count: servers.length - SHOWN })}</p>}
        </section>

        <div className='zx-side'>
          <section className='zx-card'>
            <div className='zx-form'>
              {toggle('enabled', z.t('hypnos.enabled', {}), z.t('hypnos.enabledText', {}))}
              {days('stopDays', z.t('hypnos.stop', {}), z.t('hypnos.stopText', {}))}
              {days('suspendDays', z.t('hypnos.suspend', {}), z.t('hypnos.suspendText', {}))}
              {wrongOrder && <p className='zx-danger'>{z.t('hypnos.order', {})}</p>}
            </div>
          </section>
          <section className='zx-card'>
            <div className='zx-form'>
              {toggle('shrink', z.t('hypnos.shrink', {}), z.t('hypnos.shrinkText', {}))}
              {toggle('traffic', z.t('hypnos.traffic', {}), z.t('hypnos.trafficText', {}))}
            </div>
          </section>
        </div>
      </div>
    );
  };

  return (
    <AdminContentContainer
      title={z.t('hypnos.nav', {})}
      subtitle={z.t('hypnos.text', {})}
      contentRight={
        canUpdate && (
          <div className='zx zx-actions'>
            <button type='button' className='zx-button' disabled={!dirty || busy} onClick={() => setChanges({})}>
              {z.t('admin.discard', {})}
            </button>
            <button
              type='button'
              className='zx-button zx-button-main'
              disabled={!dirty || busy || wrongOrder}
              onClick={() => void save()}
            >
              {z.t('hypnos.save', {})}
            </button>
          </div>
        )
      }
    >
      <div className='zx zh'>
        {!canUpdate && <p className='zx-hint'>{z.t('admin.onlyRead', {})}</p>}
        {content()}
      </div>
    </AdminContentContainer>
  );
}
