import { useSearchParams } from 'react-router';
import ServerContentContainer from '@/elements/containers/ServerContentContainer.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useServerStore } from '@/stores/server.ts';
import translations from '../../translations.ts';
import { problem } from '../api.ts';
import { useGame, useShelves } from '../hooks.ts';
import ListsTab from './ListsTab.tsx';
import ModsTab from './ModsTab.tsx';
import PlayersTab from './PlayersTab.tsx';
import SettingsTab from './SettingsTab.tsx';
import '../../../../../../core/frontend/ui/ui.css';
import '../olympia.css';

export default function GamePage() {
  const z = translations.useTranslations();
  const server = useServerStore((state) => state.server);
  const { data, error } = useGame(server.uuid);
  const [params, setParams] = useSearchParams();
  const canRead = useServerCan('files.read-content');
  const canStartup = useServerCan('startup.read');

  const game = data?.game;
  const { data: shelves = [] } = useShelves(server.uuid, canRead && !!game?.mods);
  const tabs = [
    game && ({ id: 'players', label: 'olympia.players.title' } as const),
    (canRead || canStartup) && ({ id: 'settings', label: 'olympia.settings.title' } as const),
    ...shelves.map(({ id }) => ({ id, label: `olympia.mods.${id}` }) as const),
    canRead && game?.lists.length && ({ id: 'lists', label: 'olympia.lists.title' } as const),
  ].filter((tab) => !!tab);
  // A game that does not tell its players has nothing to show on the first page.
  if (game && !game.query && !game.code) tabs.push(...tabs.splice(0, 1));
  const tab = tabs.find((entry) => entry.id === params.get('tab')) ?? tabs[0];

  const content = () => {
    if (!data) return error ? <p className='zx-hint'>{problem(error)}</p> : <Spinner.Centered />;
    if (tab?.id === 'players' && game) return <PlayersTab key={server.uuid} server={server.uuid} game={game} />;
    if (tab?.id === 'settings') return <SettingsTab key={server.uuid} server={server.uuid} game={game ?? null} />;
    const shelf = shelves.find((entry) => entry.id === tab?.id);
    if (shelf) return <ModsTab key={`${server.uuid}-${shelf.id}`} server={server.uuid} shelf={shelf} />;
    if (tab?.id === 'lists' && game) return <ListsTab key={server.uuid} server={server.uuid} game={game} />;
    return <p className='zx-hint'>{z.t('olympia.none', {})}</p>;
  };

  return (
    <ServerContentContainer title={z.t('olympia.nav', {})} subtitle={game?.name}>
      <div className='zx zg'>
        {data && tabs.length > 1 && (
          <nav className='zx-tabs'>
            {tabs.map((entry) => (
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
        )}
        {content()}
      </div>
    </ServerContentContainer>
  );
}
