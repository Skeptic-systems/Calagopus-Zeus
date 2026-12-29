import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import Spinner from '@/elements/feedback/Spinner.tsx';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useServerStore } from '@/stores/server.ts';
import translations from '../../../translations.ts';
import { changeList, type Game, getList, problem, queries } from '../api.ts';
import { useLabel } from '../words.ts';

export default function ListsTab({ server, game }: { server: string; game: Game }) {
  return (
    <div className='zg-lists'>
      {game.lists.map((list) => (
        <ListCard key={list.id} server={server} list={list} />
      ))}
    </div>
  );
}

const TITLES = {
  admins: 'olympia.lists.admins',
  whitelist: 'olympia.lists.whitelist',
  bans: 'olympia.lists.bans',
} as const;

function ListCard({ server, list }: { server: string; list: Game['lists'][number] }) {
  const z = translations.useTranslations();
  const label = useLabel();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const canWrite = useServerCan('files.create');
  const canCommand = useServerCan('control.console');
  const running = useServerStore((state) => state.state === 'running');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const key = queries.list(server, list.id);
  const { data, error } = useQuery({ queryKey: key, queryFn: () => getList(server, list.id), retry: false });

  // What the game keeps to itself only it can change, so it has to run.
  const usable = data?.editable ? canWrite || (canCommand && running) : canCommand && running;

  const change = async (what: { add: string } | { remove: string }) => {
    setBusy(true);
    try {
      const { sent } = await changeList(server, list.id, what);
      if ('add' in what) setText('');
      // The game writes its file a moment after the command.
      if (sent) await new Promise((resolve) => setTimeout(resolve, 1200));
      await queryClient.invalidateQueries({ queryKey: key });
    } catch (err) {
      addToast(problem(err), 'error');
    } finally {
      setBusy(false);
    }
  };
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (text.trim()) void change({ add: text.trim() });
  };

  return (
    <section className='zx-card'>
      <header className='zx-card-head'>
        <h2>{z.t(TITLES[list.id], {})}</h2>
        {data && <span className='zg-dim'>{data.entries.length}</span>}
      </header>
      {!data ? (
        <div className='zg-empty'>{error ? problem(error) : <Spinner size={18} />}</div>
      ) : (
        <>
          {data.entries.length === 0 && <p className='zg-empty'>{z.t('olympia.lists.empty', {})}</p>}
          <ul className='zg-entries'>
            {data.entries.map((entry, at) => (
              <li key={`${entry}-${at}`}>
                <span>{entry}</span>
                {usable && (
                  <button
                    type='button'
                    className='zx-link'
                    disabled={busy}
                    aria-label={z.t('olympia.lists.remove', { name: entry })}
                    onClick={() => void change({ remove: entry })}
                  >
                    <FontAwesomeIcon icon={faXmark} />
                  </button>
                )}
              </li>
            ))}
          </ul>
          {usable ? (
            <form className='zg-send zg-pad' onSubmit={add}>
              <input
                className='zx-input'
                value={text}
                maxLength={400}
                disabled={busy}
                placeholder={label(list.hint) || z.t('olympia.lists.player', {})}
                aria-label={z.t('olympia.lists.add', {})}
                onChange={(event) => setText(event.target.value)}
              />
              <button type='submit' className='zx-button' disabled={busy || !text.trim()}>
                {z.t('olympia.lists.add', {})}
              </button>
            </form>
          ) : (
            !data.editable && canCommand && <p className='zg-empty'>{z.t('olympia.lists.needsServer', {})}</p>
          )}
        </>
      )}
    </section>
  );
}
