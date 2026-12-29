import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDeferredValue, useMemo, useState } from 'react';
import sendPowerAction from '@/api/server/sendPowerAction.ts';
import getVariables from '@/api/server/startup/getVariables.ts';
import updateVariables from '@/api/server/startup/updateVariables.ts';
import Spinner from '@/elements/feedback/Spinner.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import { useBlocker } from '@/plugins/useBlocker.ts';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore, useServerStoreApi } from '@/stores/server.ts';
import translations from '../../../translations.ts';
import {
  type Field,
  fieldProblems,
  type FieldValue,
  type Game,
  getConfig,
  problem,
  queries,
  saveConfig,
} from '../api.ts';
import { fieldOf, isTechnical } from '../variables.ts';
import { useLabel } from '../words.ts';
import FieldInput from './FieldInput.tsx';
import { stopped } from './power.ts';
import ResetCard from './ResetCard.tsx';

const same = (a: FieldValue | null, b: FieldValue | null) => JSON.stringify(a) === JSON.stringify(b);

const without = <T,>(record: Record<string, T>, key: string) =>
  Object.fromEntries(Object.entries(record).filter(([other]) => other !== key));

const RESET = 'reset';

interface Section {
  id: string;
  label: string;
  fields: Field[];
}

export default function SettingsTab({ server, game }: { server: string; game: Game | null }) {
  const z = translations.useTranslations();
  const { t, language } = useTranslations();
  const label = useLabel();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const canRead = useServerCan('files.read-content');
  const canWrite = useServerCan('files.create');
  const canStartup = useServerCan('startup.read');
  const canVariables = useServerCan('startup.update');
  const canRestart = useServerCan('control.restart');
  const canDelete = useServerCan('files.delete');
  const canCycle = useServerCan(['control.start', 'control.stop'], false);
  const store = useServerStoreApi();
  const power = useServerStore((state) => state.state);

  const usesFiles = canRead && !!game?.settings;
  const config = useQuery({
    queryKey: queries.config(server),
    queryFn: () => getConfig(server),
    enabled: usesFiles,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const variables = useQuery({
    queryKey: queries.variables(server),
    queryFn: () => getVariables(server),
    enabled: canStartup,
    refetchOnWindowFocus: false,
    retry: false,
  });

  const [changes, setChanges] = useState<Record<string, FieldValue>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const query = useDeferredValue(search.trim().toLowerCase());
  const [picked, setPicked] = useState<string | null>(null);
  const [saving, setSaving] = useState<'save' | 'stop' | 'start' | null>(null);
  const [asking, setAsking] = useState(false);
  const [restart, setRestart] = useState(false);

  const sections = useMemo(() => {
    const meanings = game?.variables ?? {};
    const known = new Map(variables.data?.map((variable) => [variable.envVariable, variable]));
    const used = new Set<string>();
    const result: Section[] = (config.data?.groups ?? []).map((group, at) => ({
      id: `${at}`,
      label: label(group.label),
      // The game explains these itself, together with the other startup options.
      fields: group.fields
        .filter((field) => !field.variable || !(field.variable in meanings) || !known.has(field.variable))
        .map((field) => {
          if (field.source !== 'variable' || !field.variable) return field;
          const variable = known.get(field.variable);
          if (!variable) return { ...field, source: 'fixed' };
          used.add(field.variable);
          // The rules of the variable decide what is allowed, the game only has the better words.
          const own = fieldOf(variable, language);
          return { ...own, label: field.label, help: field.help ?? own.help, unit: field.unit };
        }),
    }));
    // Two settings of a game can be filled by the same variable.
    const seen = new Set<string>();
    for (const section of result)
      section.fields = section.fields.filter((field) => !seen.has(field.key) && seen.add(field.key));

    const rest = (variables.data ?? []).filter((variable) => !used.has(variable.envVariable));
    const explained = Object.entries(meanings).flatMap(([name, meaning]) => {
      const variable = known.get(name);
      return variable ? [fieldOf(variable, language, meaning)] : [];
    });
    const open = rest.filter((variable) => !(variable.envVariable in meanings));
    const plain = open.filter((variable) => !isTechnical(variable)).map((variable) => fieldOf(variable, language));
    const technical = open.filter(isTechnical).map((variable) => fieldOf(variable, language));
    const start = { id: 'start', label: z.t('olympia.settings.start', {}), fields: [...explained, ...plain] };
    // What a game explains is what matters most.
    if (explained.length) result.unshift(start);
    else result.push(start);
    if (technical.length)
      result.push({ id: 'technical', label: z.t('olympia.settings.technical', {}), fields: technical });
    return result.filter((section) => section.fields.length > 0);
    // `label` and `z` only change with the language.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [config.data, variables.data, language, game]);

  const all = useMemo(() => new Map(sections.flatMap((s) => s.fields).map((field) => [field.key, field])), [sections]);
  const dirty = Object.keys(changes).filter((key) => all.has(key));
  const blocker = useBlocker(dirty.length > 0 && !saving, true);

  const change = (field: Field, value: FieldValue) => {
    const unchanged = same(value, field.value) || (field.value === null && value === '');
    setErrors((before) => without(before, field.key));
    setChanges((before) => (unchanged ? without(before, field.key) : { ...before, [field.key]: value }));
  };

  const files = config.data?.files ?? [];
  const exclusive = dirty.some((key) => {
    const field = all.get(key);
    return field?.source === 'file' && files.some((file) => file.id === field.file && file.exclusive);
  });
  const running = power !== 'offline';

  const ofFile = dirty.filter((key) => all.get(key)?.source === 'file');
  const fileValues = () => Object.fromEntries(ofFile.map((key) => [key, changes[key]]));

  const write = async () => {
    const ofPanel = dirty.filter((key) => all.get(key)?.source === 'variable');
    if (ofFile.length) await saveConfig(server, fileValues());
    // From here on the first part is saved, so it must not be sent again if the second one fails.
    setChanges((before) => Object.fromEntries(Object.entries(before).filter(([key]) => !ofFile.includes(key))));
    if (ofPanel.length) {
      const values = ofPanel.map((key) => ({ envVariable: all.get(key)?.variable ?? '', value: `${changes[key]}` }));
      await updateVariables(server, values);
    }
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queries.config(server) }),
      queryClient.invalidateQueries({ queryKey: queries.variables(server) }),
    ]);
    setChanges({});
  };

  const save = async (cycle: boolean) => {
    setAsking(false);
    setErrors({});
    let off = false;
    try {
      if (cycle) {
        setSaving('save');
        await saveConfig(server, fileValues(), true);
        setSaving('stop');
        await sendPowerAction(server, 'stop');
        if (!(await stopped(store))) {
          addToast(z.t('olympia.settings.notStopped', {}), 'error');
          return;
        }
        off = true;
      }
      setSaving('save');
      await write();
      setRestart(running && !cycle);
      addToast(z.t('olympia.settings.saved', {}), 'success');
    } catch (err) {
      setErrors(fieldProblems(err));
      addToast(problem(err), 'error');
    } finally {
      // It ran before, so it runs again, also when saving did not work.
      if (off) {
        setSaving('start');
        await sendPowerAction(server, 'start').catch((err) => addToast(problem(err), 'error'));
      }
      setSaving(null);
    }
  };

  if ((usesFiles && config.isPending) || (canStartup && variables.isPending)) return <Spinner.Centered />;

  const canReset = !!game && game.resets.length > 0 && canDelete;
  const showReset = !query && (picked === RESET || sections.length === 0) && canReset;
  const missing = files.filter((file) => file.missing && !file.create);
  const words = (field: Field) =>
    `${label(field.label)} ${label(field.help)} ${field.key} ${typeof field.label === 'string' ? '' : field.label[0]}`;
  const found = query
    ? sections
        .map((section) => ({
          ...section,
          fields: section.fields.filter((field) => words(field).toLowerCase().includes(query)),
        }))
        .filter((section) => section.fields.length > 0)
    : picked === RESET && canReset
      ? []
      : sections.filter((section) => section.id === (picked ?? sections[0]?.id));

  return (
    <div className='zg-settings'>
      <aside>
        <label className='zx-search zg-search'>
          <FontAwesomeIcon icon={faMagnifyingGlass} />
          <input
            type='search'
            value={search}
            placeholder={z.t('olympia.settings.search', { count: all.size })}
            aria-label={z.t('olympia.settings.searchLabel', {})}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <nav aria-label={z.t('olympia.settings.title', {})}>
          {sections.map((section) => {
            const changed = section.fields.filter((field) => field.key in changes).length;
            return (
              <button
                key={section.id}
                type='button'
                aria-current={!query && section.id === found[0]?.id ? 'true' : undefined}
                onClick={() => {
                  setSearch('');
                  setPicked(section.id);
                }}
              >
                <span>{section.label}</span>
                {changed > 0 ? <i className='zx-diamond' /> : <small>{section.fields.length}</small>}
              </button>
            );
          })}
          {canReset && (
            <button
              type='button'
              aria-current={showReset ? 'true' : undefined}
              onClick={() => {
                setSearch('');
                setPicked(RESET);
              }}
            >
              <span>{z.t('olympia.reset.title', {})}</span>
            </button>
          )}
        </nav>
      </aside>

      <div className='zg-stack'>
        {config.error && <p className='zg-note'>{problem(config.error)}</p>}
        {variables.error && <p className='zg-note'>{problem(variables.error)}</p>}
        {missing.map((file) => (
          <p key={file.id} className='zg-note'>
            {z.t('olympia.settings.missing', { file: file.path })}
          </p>
        ))}
        {showReset && game && <ResetCard server={server} game={game} />}
        {found.length === 0 && !showReset && (
          <p className='zg-note'>{z.t(query ? 'olympia.settings.nothing' : 'olympia.settings.none', {})}</p>
        )}
        {found.map((section) => (
          <section key={section.id} className='zx-card'>
            <header className='zx-card-head'>
              <h2>{section.label}</h2>
            </header>
            {section.fields.map((field) => {
              const readOnly =
                field.source === 'fixed' ||
                (field.source === 'variable' ? !canVariables : !canWrite) ||
                (field.source === 'file' && missing.some((file) => file.id === field.file));
              const error = errors[field.key];
              return (
                <div key={field.key} className='zx-row zg-row' data-changed={field.key in changes || undefined}>
                  <div>
                    <h3>{label(field.label)}</h3>
                    {field.help && <p>{label(field.help)}</p>}
                    {field.source === 'fixed' && <p>{z.t('olympia.settings.fixed', {})}</p>}
                    {error && <p className='zx-danger'>{error}</p>}
                  </div>
                  <div className='zx-row-control'>
                    <FieldInput
                      field={field}
                      value={changes[field.key] ?? field.value}
                      disabled={readOnly || !!saving}
                      onChange={(value) => change(field, value)}
                    />
                  </div>
                </div>
              );
            })}
          </section>
        ))}
      </div>

      {(dirty.length > 0 || restart || saving) && (
        <div className='zg-save' role='status'>
          <p>
            {saving
              ? z.t(`olympia.settings.${saving}Now`, {})
              : dirty.length > 0
                ? z.t('olympia.settings.changed', { count: dirty.length })
                : z.t('olympia.settings.restartText', {})}
          </p>
          {dirty.length > 0 ? (
            <div className='zx-actions'>
              <button type='button' className='zx-button' disabled={!!saving} onClick={() => setChanges({})}>
                {z.t('admin.discard', {})}
              </button>
              <button
                type='button'
                className='zx-button zx-button-main'
                disabled={!!saving}
                onClick={() => (exclusive && running ? setAsking(true) : void save(false))}
              >
                {z.t('olympia.save', {})}
              </button>
            </div>
          ) : (
            restart && (
              <div className='zx-actions'>
                <button type='button' className='zx-button' onClick={() => setRestart(false)}>
                  {z.t('olympia.settings.later', {})}
                </button>
                {canRestart && (
                  <button
                    type='button'
                    className='zx-button zx-button-main'
                    onClick={() => {
                      setRestart(false);
                      sendPowerAction(server, 'restart').catch((err) => addToast(problem(err), 'error'));
                    }}
                  >
                    {z.t('olympia.settings.restart', {})}
                  </button>
                )}
              </div>
            )
          )}
        </div>
      )}

      <ConfirmationModal
        opened={asking}
        onClose={() => setAsking(false)}
        title={z.t('olympia.settings.exclusiveTitle', {})}
        confirm={z.t(canCycle ? 'olympia.settings.exclusiveConfirm' : 'olympia.settings.understood', {})}
        onConfirmed={() => (canCycle ? void save(true) : setAsking(false))}
      >
        {z.t(canCycle ? 'olympia.settings.exclusiveText' : 'olympia.settings.exclusiveStop', {})}
      </ConfirmationModal>
      <ConfirmationModal
        opened={blocker.state === 'blocked'}
        onClose={() => blocker.reset()}
        title={t('common.modal.unsavedChanges.title', {})}
        confirm={t('common.button.leavePage', {})}
        onConfirmed={() => blocker.proceed()}
      >
        {t('common.modal.unsavedChanges.content', {}).md()}
      </ConfirmationModal>
    </div>
  );
}
