import { faArrowDown, faArrowUp, faCube, faMagnifyingGlass, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import sendPowerAction from '@/api/server/sendPowerAction.ts';
import updateVariables from '@/api/server/startup/updateVariables.ts';
import Spinner from '@/elements/feedback/Spinner.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';
import translations from '../../../translations.ts';
import {
  getInstalled,
  type InstalledMod,
  installMod,
  type Mod,
  problem,
  queries,
  removeMod,
  searchMods,
  type Shelf,
  STORES,
} from '../api.ts';

const PATIENCE = 350;
const VERSION = /^\d{1,2}\.\d{1,2}(\.\d{1,2})?$/;

function useSettled(value: string) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), PATIENCE);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}

export default function ModsTab({ server, shelf }: { server: string; shelf: Shelf }) {
  if (shelf.missing) return <Missing server={server} shelf={shelf} reason={shelf.missing} />;
  return <Shop server={server} shelf={shelf} />;
}

/** Why there are no mods yet, and what helps. */
function Missing({ server, shelf, reason }: { server: string; shelf: Shelf; reason: NonNullable<Shelf['missing']> }) {
  const z = translations.useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const canVariables = useServerCan('startup.update');
  const [busy, setBusy] = useState(false);

  const switchOn = async () => {
    setBusy(true);
    try {
      await updateVariables(server, [{ envVariable: 'FRAMEWORK', value: 'oxide' }]);
      await queryClient.invalidateQueries({ queryKey: queries.shelves(server) });
      void queryClient.invalidateQueries({ queryKey: queries.variables(server) });
      addToast(z.t('olympia.mods.switched', {}), 'success');
    } catch (err) {
      addToast(problem(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className='zx-card zg-pad zg-missing'>
      <h2>{z.t(`olympia.mods.missing.${reason}`, {})}</h2>
      <p>{z.t(`olympia.mods.missing.${reason}Text`, {})}</p>
      {reason === 'framework' && shelf.switchable && canVariables && (
        <button type='button' className='zx-button zx-button-main' disabled={busy} onClick={() => void switchOn()}>
          {z.t('olympia.mods.switchOn', {})}
        </button>
      )}
    </section>
  );
}

function Shop({ server, shelf }: { server: string; shelf: Shelf }) {
  const z = translations.useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const canVariables = useServerCan('startup.update');
  const canCreate = useServerCan('files.create');
  const canDelete = useServerCan('files.delete');
  const canRestart = useServerCan('control.restart');
  const running = useServerStore((state) => state.state !== 'offline');

  const [typed, setTyped] = useState('');
  const [chosen, setChosen] = useState('');
  const text = useSettled(typed.trim());
  const version = shelf.version ?? (VERSION.test(chosen) ? chosen : undefined);
  const asksVersion = shelf.versioned && !shelf.version;
  const [busy, setBusy] = useState<string | null>(null);
  const [asked, setAsked] = useState<InstalledMod | null>(null);
  const [restart, setRestart] = useState(false);

  const { variable } = shelf;
  const canAdd = variable ? canVariables : canCreate;
  const canRemove = variable ? canVariables : canDelete;
  const key = queries.installed(server, shelf.id);
  const installed = useQuery({
    queryKey: [...key, version ?? ''],
    queryFn: () => getInstalled(server, shelf.id, version),
    refetchOnWindowFocus: false,
    retry: false,
  });
  const found = useInfiniteQuery({
    queryKey: ['zeus', 'olympia', server, 'store', shelf.id, text, version ?? ''],
    queryFn: ({ pageParam }) => searchMods(server, shelf.id, { q: text, page: pageParam, version }),
    initialPageParam: 0,
    getNextPageParam: (last, _, page) => (last.more ? page + 1 : undefined),
    enabled: shelf.searchable && (!asksVersion || !!version),
    placeholderData: (before) => before,
    refetchOnWindowFocus: false,
    retry: false,
  });

  const own = installed.data ?? [];
  const has = new Map(own.filter((mod) => mod.id).map((mod) => [mod.id.toLowerCase(), mod]));
  const outdated = own.filter((mod) => mod.newer && mod.id);

  /** Runs one change at a time and shows what came of it. */
  const work = async (id: string, change: () => Promise<string | null>) => {
    setBusy(id);
    try {
      const message = await change();
      if (message) addToast(message, 'success');
      // Rust loads plugins while it runs.
      if (shelf.source !== 'umod') setRestart(running);
    } catch (err) {
      addToast(problem(err), 'error');
    } finally {
      await queryClient.invalidateQueries({ queryKey: key });
      setBusy(null);
    }
  };

  const saveOrder = async (ids: string[]) => {
    if (!variable) return;
    await updateVariables(server, [{ envVariable: variable, value: ids.join(',') }]);
    void queryClient.invalidateQueries({ queryKey: queries.variables(server) });
  };
  const keys = own.map((mod) => mod.key);

  const install = async (id: string, name: string) => {
    if (variable) {
      if (!keys.includes(id)) await saveOrder([...keys, id]);
      return z.t('olympia.mods.added', { name });
    }
    const result = await installMod(server, shelf.id, { id, version });
    if (result.missing.length > 0)
      addToast(z.t('olympia.mods.incomplete', { names: result.missing.join(', ') }), 'warning');
    return z.t('olympia.mods.installed', { name: result.installed.join(', ') || name });
  };

  const remove = async (mod: InstalledMod) => {
    if (variable) await saveOrder(keys.filter((other) => other !== mod.key));
    else await removeMod(server, shelf.id, mod.key);
    return z.t('olympia.mods.removed', { name: mod.name });
  };

  const move = (at: number, by: number) => {
    const next = [...keys];
    [next[at], next[at + by]] = [next[at + by], next[at]];
    void work(`move-${at}`, async () => {
      await saveOrder(next);
      return null;
    });
  };

  const updateAll = async () => {
    for (const mod of outdated) await installMod(server, shelf.id, { id: mod.id, version });
    return z.t('olympia.mods.updated', { count: outdated.length });
  };

  const items = found.data?.pages.flatMap((page) => page.items) ?? [];
  const store = STORES[shelf.source];

  const results = () => {
    if (!shelf.searchable)
      return <AddByNumber disabled={!canAdd || !!busy} onAdd={(id) => work(id, () => install(id, id))} />;
    if (asksVersion && !version) return <p className='zg-empty'>{z.t('olympia.mods.versionText', {})}</p>;
    if (found.error) return <p className='zg-empty'>{problem(found.error)}</p>;
    if (found.isPending) return <Spinner.Centered />;
    if (items.length === 0) return <p className='zg-empty'>{z.t('olympia.mods.nothing', {})}</p>;
    return (
      <ul className='zg-mods' data-old={found.isPlaceholderData || undefined}>
        {items.map((mod) => {
          const there = has.get(mod.id.toLowerCase());
          return (
            <ModRow key={mod.id} mod={mod}>
              <button
                type='button'
                className='zx-button'
                disabled={!canAdd || !!busy || !!there || installed.isPending}
                onClick={() => void work(mod.id, () => install(mod.id, mod.name))}
              >
                {z.t(
                  busy === mod.id
                    ? 'olympia.mods.installing'
                    : there
                      ? 'olympia.mods.there'
                      : variable
                        ? 'olympia.mods.add'
                        : 'olympia.mods.install',
                  {},
                )}
              </button>
            </ModRow>
          );
        })}
      </ul>
    );
  };

  return (
    <div className='zx-columns zg-shop'>
      <section className='zx-card'>
        <header className='zx-card-head zg-shop-head'>
          <h2>{store}</h2>
          {asksVersion && (
            <input
              className='zx-input zg-version'
              value={chosen}
              maxLength={8}
              placeholder={z.t('olympia.mods.version', {})}
              aria-label={z.t('olympia.mods.version', {})}
              onChange={(event) => setChosen(event.target.value.trim())}
            />
          )}
          {shelf.searchable && (
            <label className='zx-search'>
              <FontAwesomeIcon icon={faMagnifyingGlass} />
              <input
                type='search'
                value={typed}
                maxLength={100}
                placeholder={z.t(`olympia.mods.search.${shelf.id}`, {})}
                aria-label={z.t(`olympia.mods.search.${shelf.id}`, {})}
                onChange={(event) => setTyped(event.target.value)}
              />
            </label>
          )}
        </header>
        {results()}
        {found.hasNextPage && items.length > 0 && (
          <footer className='zg-more'>
            <button
              type='button'
              className='zx-button'
              disabled={found.isFetchingNextPage}
              onClick={() => void found.fetchNextPage()}
            >
              {z.t('olympia.mods.more', {})}
            </button>
          </footer>
        )}
      </section>

      <section className='zx-card zg-installed'>
        <header className='zx-card-head'>
          <h2>{z.t('olympia.mods.own', {})}</h2>
          {outdated.length > 1 && canAdd && canDelete ? (
            <button type='button' className='zx-link' disabled={!!busy} onClick={() => void work('all', updateAll)}>
              {z.t('olympia.mods.updateAll', { count: outdated.length })}
            </button>
          ) : (
            own.length > 0 && <span className='zg-dim'>{own.length}</span>
          )}
        </header>
        {installed.isPending && <Spinner.Centered />}
        {installed.error && <p className='zg-empty'>{problem(installed.error)}</p>}
        {installed.data && own.length === 0 && <p className='zg-empty'>{z.t('olympia.mods.none', {})}</p>}
        {own.length > 0 && (
          <ul className='zg-mods'>
            {own.map((mod, at) => (
              <ModRow key={mod.key} mod={mod} small>
                {mod.newer && mod.id && canAdd && canDelete && (
                  <button
                    type='button'
                    className='zx-button'
                    disabled={!!busy}
                    title={mod.newer}
                    onClick={() => void work(mod.key, () => install(mod.id, mod.name))}
                  >
                    {z.t(busy === mod.key ? 'olympia.mods.installing' : 'olympia.mods.update', {})}
                  </button>
                )}
                {variable && canVariables && own.length > 1 && (
                  <>
                    <IconButton
                      icon={faArrowUp}
                      label={z.t('olympia.mods.up', { name: mod.name })}
                      disabled={!!busy || at === 0}
                      onClick={() => move(at, -1)}
                    />
                    <IconButton
                      icon={faArrowDown}
                      label={z.t('olympia.mods.down', { name: mod.name })}
                      disabled={!!busy || at === own.length - 1}
                      onClick={() => move(at, 1)}
                    />
                  </>
                )}
                {canRemove && (
                  <IconButton
                    icon={faTrash}
                    label={z.t('olympia.mods.remove', { name: mod.name })}
                    disabled={!!busy}
                    // What the store does not know cannot be installed again with a click.
                    onClick={() => (mod.id ? void work(`remove-${mod.key}`, () => remove(mod)) : setAsked(mod))}
                  />
                )}
              </ModRow>
            ))}
          </ul>
        )}
        {variable && own.length > 1 && <p className='zg-empty zg-foot'>{z.t('olympia.mods.order', {})}</p>}
        {shelf.shared && <p className='zg-empty zg-foot'>{z.t('olympia.mods.shared', {})}</p>}
      </section>

      {restart && running && (
        <div className='zg-save' role='status'>
          <p>{z.t('olympia.mods.restartText', {})}</p>
          <div className='zx-actions'>
            <button type='button' className='zx-button' onClick={() => setRestart(false)}>
              {z.t('olympia.settings.later', {})}
            </button>
            {canRestart && (
              <button
                type='button'
                className='zx-button zx-button-main'
                disabled={!!busy}
                onClick={() => {
                  setRestart(false);
                  sendPowerAction(server, 'restart').catch((err) => addToast(problem(err), 'error'));
                }}
              >
                {z.t('olympia.settings.restart', {})}
              </button>
            )}
          </div>
        </div>
      )}

      <ConfirmationModal
        opened={!!asked}
        onClose={() => setAsked(null)}
        title={asked ? z.t('olympia.mods.remove', { name: asked.name }) : ''}
        confirm={z.t('olympia.mods.delete', {})}
        onConfirmed={() => {
          if (asked) void work(`remove-${asked.key}`, () => remove(asked));
          setAsked(null);
        }}
      >
        {z.t('olympia.mods.unknown', {})}
      </ConfirmationModal>
    </div>
  );
}

interface ModRowProps {
  mod: Mod;
  small?: boolean;
  children: ReactNode;
}

function ModRow({ mod, small, children }: ModRowProps) {
  const z = translations.useTranslations();
  const { language } = useTranslations();
  const { newer } = mod as Partial<InstalledMod>;
  const facts = small
    ? [newer ? `${mod.version ?? '?'} → ${newer}` : mod.version]
    : [
        mod.author,
        mod.downloads !== null && z.t('olympia.mods.downloads', { count: compact(mod.downloads, language) }),
      ];
  const known = facts.filter(Boolean);
  return (
    <li data-small={small}>
      <Picture key={mod.icon} src={mod.icon} />
      <div>
        <h3>
          {mod.page ? (
            <a href={mod.page} target='_blank' rel='noreferrer'>
              {mod.name}
            </a>
          ) : (
            mod.name
          )}
        </h3>
        {!small && mod.summary && <p className='zg-summary'>{mod.summary}</p>}
        {known.length > 0 && <p>{known.join(' · ')}</p>}
      </div>
      <span className='zg-mod-actions'>{children}</span>
    </li>
  );
}

function Picture({ src }: { src: string | null }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className='zg-picture' aria-hidden='true'>
      {src && !broken ? (
        <img src={src} alt='' loading='lazy' referrerPolicy='no-referrer' onError={() => setBroken(true)} />
      ) : (
        <FontAwesomeIcon icon={faCube} />
      )}
    </span>
  );
}

const compact = (count: number, language: string) =>
  new Intl.NumberFormat(language, { notation: 'compact', maximumFractionDigits: 1 }).format(count);

interface IconButtonProps {
  icon: typeof faTrash;
  label: string;
  disabled: boolean;
  onClick: () => void;
}

function IconButton({ icon, label, disabled, onClick }: IconButtonProps) {
  return (
    <button
      type='button'
      className='zx-link zg-icon'
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      <FontAwesomeIcon icon={icon} size='sm' />
    </button>
  );
}

/** For stores that cannot be searched without a key. */
function AddByNumber({ disabled, onAdd }: { disabled: boolean; onAdd: (id: string) => Promise<void> }) {
  const z = translations.useTranslations();
  const [text, setText] = useState('');
  const id = text.match(/\d{3,20}/)?.[0];
  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (!id) return;
    await onAdd(id);
    setText('');
  };
  return (
    <div className='zg-actions'>
      <p>{z.t('olympia.mods.noKey', {})}</p>
      <form className='zg-send' onSubmit={(event) => void add(event)}>
        <input
          className='zx-input'
          value={text}
          inputMode='numeric'
          maxLength={200}
          placeholder={z.t('olympia.mods.number', {})}
          aria-label={z.t('olympia.mods.number', {})}
          disabled={disabled}
          onChange={(event) => setText(event.target.value)}
        />
        <button type='submit' className='zx-button' disabled={disabled || !id}>
          {z.t('olympia.mods.add', {})}
        </button>
      </form>
    </div>
  );
}
