import { faUsers } from '@fortawesome/free-solid-svg-icons';
import { useEffect } from 'react';
import { NavLink } from 'react-router';
import Indicator from '@/elements/data-display/Indicator.tsx';
import { useServerStore } from '@/stores/server.ts';
import translations from '../../translations.ts';
import { useGame, usePlayers } from './hooks.ts';

/** Shows the page of the game only for servers that have one. */
export function GameAccess() {
  const server = useServerStore((state) => state.server);
  return server?.uuid ? <Access server={server.uuid} /> : null;
}

function Access({ server }: { server: string }) {
  const shown = !!useGame(server).data?.game;
  useEffect(() => {
    document.documentElement.toggleAttribute('data-zeus-game', shown);
    return () => document.documentElement.removeAttribute('data-zeus-game');
  }, [shown]);

  return null;
}

/** The number of players between the address and the uptime of the console. */
export function PlayerIndicator() {
  const z = translations.useTranslations();
  const server = useServerStore((state) => state.server);
  const { data: info } = useGame(server.uuid);
  const { status } = usePlayers(server.uuid, !!info?.enabled);
  if (!status) return null;

  const count = `${status.players} / ${status.max}`;
  return (
    <Indicator icon={faUsers} label={z.t('olympia.players.title', {})} className='tabular-nums'>
      {info?.game ? <NavLink to={`/server/${server.uuidShort}/game`}>{count}</NavLink> : count}
    </Indicator>
  );
}
