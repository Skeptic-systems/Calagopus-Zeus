import { faArrowUpRightFromSquare } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import CopyOnClick from '@/elements/CopyOnClick.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import RedactedText from '@/elements/typography/RedactedText.tsx';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import translations from '../../../translations.ts';
import { type Game, type GameAction, type Player, problem, queries, runAction } from '../api.ts';
import { usePlayers } from '../hooks.ts';
import { useActionName, useLabel } from '../words.ts';

function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}

export default function PlayersTab({ server, game }: { server: string; game: Game }) {
  const z = translations.useTranslations();
  const name = useActionName();
  const label = useLabel();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const canCommand = useServerCan('control.console');
  const { status, running, isPending } = usePlayers(server);
  const [asked, setAsked] = useState<{ action: GameAction; player?: Player } | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: GameAction, player?: Player, text?: string) => {
    setBusy(true);
    try {
      await runAction(server, action.id, { player: player?.name, id: player?.id, text });
      addToast(z.t('olympia.actions.done', { name: name(action) }), 'success');
      // The game needs a moment, and the panel keeps an answer for ten seconds.
      setTimeout(() => void queryClient.invalidateQueries({ queryKey: queries.players(server) }), 10_500);
      return true;
    } catch (err) {
      addToast(problem(err), 'error');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const forPlayer = canCommand ? game.actions.filter((action) => action.player) : [];
  const forServer = canCommand ? game.actions.filter((action) => !action.player) : [];
  const empty = () => {
    if (!running) return z.t('olympia.players.offline', {});
    if (!game.query) return label(game.hint) || z.t('olympia.players.unsupported', {});
    if (isPending) return z.t('olympia.players.asking', {});
    if (!status) return label(game.hint) || z.t('olympia.players.silent', {});
    return z.t(status.players > 0 ? 'olympia.players.nameless' : 'olympia.players.nobody', {});
  };

  return (
    <div className='zx-columns'>
      <section className='zx-card'>
        <header className='zg-count' data-on={!!status || undefined}>
          <p>
            <b>{status ? status.players : '–'}</b>
            {status && status.max > 0 && <span> / {status.max}</span>}
          </p>
          <p>{z.t('olympia.players.online', {})}</p>
          {status && status.max > 0 && (
            <div className='zg-bar' aria-hidden='true'>
              <i style={{ width: `${Math.min(100, (status.players / status.max) * 100)}%` }} />
            </div>
          )}
        </header>
        {status && status.list.length > 0 ? (
          <ul className='zg-players'>
            {status.list.map((player, at) => (
              <li key={`${player.id ?? player.name}-${at}`}>
                <b>{player.name}</b>
                <span>
                  {[
                    player.time !== undefined && duration(player.time),
                    player.score !== undefined && z.t('olympia.players.score', { value: player.score }),
                    player.ping !== undefined && `${player.ping} ms`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <span className='zg-player-actions'>
                  {forPlayer
                    .filter((action) => player.id || !action.numbered)
                    .map((action) => (
                      <button
                        key={action.id}
                        type='button'
                        className='zx-link'
                        disabled={busy}
                        onClick={() => setAsked({ action, player })}
                      >
                        {name(action)}
                      </button>
                    ))}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className='zg-empty'>{empty()}</p>
        )}
        {status && status.list.length > 0 && status.list.length < status.players && (
          <p className='zg-empty'>{z.t('olympia.players.more', { count: status.players - status.list.length })}</p>
        )}
      </section>

      <div className='zx-side'>
        <section className='zx-card'>
          <header className='zx-card-head'>
            <h2>{z.t('olympia.players.server', {})}</h2>
            {game.connect && status && (
              <a className='zx-button zg-join' href={game.connect}>
                {z.t('olympia.players.join', {})}
                <FontAwesomeIcon icon={faArrowUpRightFromSquare} size='xs' />
              </a>
            )}
          </header>
          <dl className='zg-facts'>
            <Fact label={z.t('olympia.players.game', {})} value={game.name} />
            <Fact label={z.t('olympia.players.name', {})} value={status?.name} />
            <Fact label={z.t('olympia.players.map', {})} value={status?.map} />
            <Fact label={z.t('olympia.players.version', {})} value={status?.version} />
            <Fact label={z.t('olympia.players.bots', {})} value={status?.bots ? `${status.bots}` : undefined} />
            {game.code && (
              <div>
                <dt>{label(game.code.label)}</dt>
                <dd>
                  <CopyOnClick content={game.code.value}>
                    <RedactedText value={game.code.value} />
                  </CopyOnClick>
                </dd>
              </div>
            )}
            {game.address && (
              <div>
                <dt>{z.t('olympia.players.address', {})}</dt>
                <dd>
                  <CopyOnClick content={game.address}>
                    <RedactedText value={game.address} />
                  </CopyOnClick>
                </dd>
              </div>
            )}
          </dl>
        </section>

        {forServer.length > 0 && (
          <section className='zx-card'>
            <header className='zx-card-head'>
              <h2>{z.t('olympia.actions.title', {})}</h2>
            </header>
            <div className='zg-actions'>
              {forServer
                .filter((action) => action.text)
                .map((action) => (
                  <TextAction
                    key={action.id}
                    label={name(action)}
                    disabled={busy || !running}
                    onSend={(text) => run(action, undefined, text)}
                  />
                ))}
              <div className='zg-buttons'>
                {forServer
                  .filter((action) => !action.text)
                  .map((action) => (
                    <button
                      key={action.id}
                      type='button'
                      className={`zx-button${action.danger ? ' zx-danger' : ''}`}
                      disabled={busy || !running}
                      onClick={() => (action.danger ? setAsked({ action }) : void run(action))}
                    >
                      {name(action)}
                    </button>
                  ))}
              </div>
            </div>
          </section>
        )}
      </div>

      <ConfirmationModal
        opened={!!asked}
        onClose={() => setAsked(null)}
        title={asked ? name(asked.action) : ''}
        confirm={asked ? name(asked.action) : ''}
        onConfirmed={async () => {
          if (asked) await run(asked.action, asked.player);
          setAsked(null);
        }}
      >
        {asked?.player
          ? z.t('olympia.actions.sure', { name: asked.player.name })
          : z.t('olympia.actions.sureServer', {})}
      </ConfirmationModal>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string | undefined }) {
  if (!value) return null;
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

interface TextActionProps {
  label: string;
  disabled: boolean;
  onSend: (text: string) => Promise<boolean>;
}

function TextAction({ label, disabled, onSend }: TextActionProps) {
  const z = translations.useTranslations();
  const [text, setText] = useState('');
  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (text.trim() && (await onSend(text.trim()))) setText('');
  };
  return (
    <form className='zg-send' onSubmit={(event) => void send(event)}>
      <input
        className='zx-input'
        value={text}
        maxLength={400}
        placeholder={label}
        aria-label={label}
        disabled={disabled}
        onChange={(event) => setText(event.target.value)}
      />
      <button type='submit' className='zx-button' disabled={disabled || !text.trim()}>
        {z.t('olympia.actions.send', {})}
      </button>
    </form>
  );
}
