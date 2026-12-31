import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDeferredValue, useMemo, useState } from 'react';
import AdminContentContainer from '@/elements/containers/AdminContentContainer.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import Switch from '@/elements/input/Switch.tsx';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import translations from '../../translations.ts';
import { getOverview, type OlympiaOverview, type OlympiaSettings, problem, queries, updateSettings } from '../api.ts';
import '../../../../../../core/frontend/ui/ui.css';
import '../olympia.css';

export default function AdminPage() {
  const z = translations.useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const canUpdate = useAdminCan('zeus-olympia.update');
  const { data, error } = useQuery({ queryKey: queries.admin, queryFn: getOverview });
  const [changes, setChanges] = useState<Partial<OlympiaSettings>>({});
  /** `undefined` leaves the key as it is, empty forgets it. */
  const [curseforge, setCurseforge] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const query = useDeferredValue(search.trim().toLowerCase());

  const settings = useMemo(() => data && { ...data.settings, ...changes }, [data, changes]);
  const dirty = !!data && (curseforge !== undefined || JSON.stringify(settings) !== JSON.stringify(data.settings));
  const discard = () => {
    setChanges({});
    setCurseforge(undefined);
  };

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const saved = await updateSettings(settings, curseforge?.trim());
      queryClient.setQueryData<OlympiaOverview>(queries.admin, (before) => before && { ...before, ...saved });
      discard();
      addToast(z.t('olympia.admin.saved', {}), 'success');
    } catch (err) {
      addToast(problem(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const content = () => {
    if (!data || !settings) return error ? <p className='zx-hint'>{problem(error)}</p> : <Spinner.Centered />;
    const names = new Map(data.games.map((game) => [game.id, game.name]));
    // Eggs without a game are mostly tools, so they come last. The order stays while somebody picks.
    const found = data.eggs.filter((egg) => `${egg.name} ${egg.nest}`.toLowerCase().includes(query));
    const eggs = [...found.filter((egg) => egg.detected), ...found.filter((egg) => !egg.detected)];
    const known = data.eggs.filter((egg) => (settings.eggs[egg.uuid] ?? egg.detected ?? 'none') !== 'none').length;
    const pick = (uuid: string, id: string) => {
      const { [uuid]: _, ...rest } = settings.eggs;
      setChanges({ ...changes, eggs: id ? { ...rest, [uuid]: id } : rest });
    };
    return (
      <div className='zx-columns'>
        <section className='zx-card'>
          <header className='zx-card-head'>
            <h2>{z.t('olympia.admin.eggs', {})}</h2>
            <label className='zx-search'>
              <FontAwesomeIcon icon={faMagnifyingGlass} />
              <input
                type='search'
                value={search}
                placeholder={z.t('eggs.search', { count: data.eggs.length })}
                aria-label={z.t('olympia.admin.eggs', {})}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
          </header>
          <div className='zg-eggs'>
            {eggs.map((egg) => (
              <div key={egg.uuid} className='zx-row'>
                <div>
                  <h3>{egg.name}</h3>
                  <p>{egg.nest}</p>
                </div>
                <div className='zx-row-control'>
                  <select
                    className='zx-input'
                    value={settings.eggs[egg.uuid] ?? ''}
                    disabled={!canUpdate || saving}
                    aria-label={z.t('olympia.admin.gameOf', { name: egg.name })}
                    onChange={(event) => pick(egg.uuid, event.target.value)}
                  >
                    <option value=''>
                      {z.t('olympia.admin.auto', {
                        name: (egg.detected && names.get(egg.detected)) || z.t('olympia.admin.noGame', {}),
                      })}
                    </option>
                    <option value='none'>{z.t('olympia.admin.noGame', {})}</option>
                    {data.games.map((game) => (
                      <option key={game.id} value={game.id}>
                        {game.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
            {eggs.length === 0 && <p className='zg-empty'>{z.t('eggs.none', {})}</p>}
          </div>
        </section>

        <div className='zx-side'>
          <section className='zx-card'>
            <div className='zx-form'>
              <div>
                <label className='zx-switch'>
                  <span>
                    <h3>{z.t('olympia.admin.enabled', {})}</h3>
                    <p>{z.t('olympia.admin.enabledText', {})}</p>
                  </span>
                  <Switch
                    checked={settings.enabled}
                    disabled={!canUpdate || saving}
                    aria-label={z.t('olympia.admin.enabled', {})}
                    onChange={(event) => setChanges({ ...changes, enabled: event.currentTarget.checked })}
                  />
                </label>
              </div>
              <div>
                <label className='zx-switch'>
                  <span>
                    <h3>{z.t('schedules.raise', {})}</h3>
                    <p>{z.t('schedules.raiseText', {})}</p>
                  </span>
                  <Switch
                    checked={settings.raise_backup_limit}
                    disabled={!canUpdate || saving}
                    aria-label={z.t('schedules.raise', {})}
                    onChange={(event) => setChanges({ ...changes, raise_backup_limit: event.currentTarget.checked })}
                  />
                </label>
              </div>
              <p>{z.t('olympia.admin.known', { count: known, total: data.eggs.length })}</p>
            </div>
          </section>
          <section className='zx-card'>
            <div className='zx-form'>
              <div>
                <h3>{z.t('olympia.admin.curseforge', {})}</h3>
                <p>{z.t('olympia.admin.curseforgeText', {})}</p>
                <input
                  type='password'
                  className='zx-input'
                  autoComplete='new-password'
                  value={curseforge ?? ''}
                  disabled={!canUpdate || saving}
                  placeholder={z.t(
                    data.curseforge && curseforge === undefined ? 'olympia.admin.keySaved' : 'olympia.admin.key',
                    {},
                  )}
                  aria-label={z.t('olympia.admin.curseforge', {})}
                  onChange={(event) => setCurseforge(event.target.value || undefined)}
                />
                <div className='zx-actions'>
                  <a className='zx-link' href='https://console.curseforge.com/' target='_blank' rel='noreferrer'>
                    {z.t('olympia.admin.getKey', {})}
                  </a>
                  {data.curseforge && canUpdate && curseforge === undefined && (
                    <button type='button' className='zx-link' onClick={() => setCurseforge('')}>
                      {z.t('olympia.admin.forgetKey', {})}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
          <section className='zx-card'>
            <header className='zx-card-head'>
              <h2>{z.t('olympia.admin.games', {})}</h2>
              <span className='zg-dim'>{data.games.length}</span>
            </header>
            <ul className='zg-games'>
              {data.games.map((game) => (
                <li key={game.id}>
                  <span>{game.name}</span>
                  <span>
                    {[
                      game.query && z.t('olympia.admin.players', {}),
                      game.settings > 0 && z.t('olympia.admin.settings', { count: game.settings }),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    );
  };

  return (
    <AdminContentContainer
      title={z.t('olympia.admin.nav', {})}
      subtitle={z.t('olympia.admin.text', {})}
      contentRight={
        canUpdate && (
          <div className='zx zx-actions'>
            <button type='button' className='zx-button' disabled={!dirty || saving} onClick={discard}>
              {z.t('admin.discard', {})}
            </button>
            <button
              type='button'
              className='zx-button zx-button-main'
              disabled={!dirty || saving}
              onClick={() => void save()}
            >
              {z.t('olympia.save', {})}
            </button>
          </div>
        )
      }
    >
      <div className='zx zg'>
        {!canUpdate && <p className='zx-hint'>{z.t('admin.onlyRead', {})}</p>}
        {content()}
      </div>
    </AdminContentContainer>
  );
}
