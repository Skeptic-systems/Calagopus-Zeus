import type { z } from 'zod';
import { faCircleCheck, faMoon, faServer } from '@fortawesome/free-solid-svg-icons';
import classNames from 'classnames';
import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import { NoItems } from '@/elements/data-display/Table.tsx';
import EmptyState from '@/elements/feedback/EmptyState.tsx';
import ErrorState from '@/elements/feedback/ErrorState.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import Checkbox from '@/elements/input/Checkbox.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Group from '@/elements/layout/Group.tsx';
import SubNavigation from '@/elements/navigation/SubNavigation.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { serverPowerAction } from '@/lib/schemas/server/server.ts';
// Inside this file the import below is the original, everywhere else it is this file (see overrides.ts).
import StockDashboardHome from '@/pages/dashboard/home/DashboardHome.tsx';
import ServerPowerActionBar from '@/pages/dashboard/home/ServerPowerActionBar.tsx';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useBulkPowerActions } from '@/plugins/server/useBulkPowerActions.ts';
import { useServerSelection } from '@/plugins/server/useServerSelection.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { loadServers, type Presence, useNodeUsage, usePresence, useSeesAllServers } from '../lib/servers.ts';
import translations from '../translations.ts';
import ServerItem from './ServerItem.tsx';

type Tab = Extract<Presence, 'online' | 'offline'> | 'all';

// The panel only knows these addresses below the dashboard, so the offline servers take over the
// one of the other users' servers.
const LINKS: Record<Tab, string> = { online: '/', offline: '/others', all: '/all' };

function ServerList({ tab }: { tab: Tab }) {
  const { t } = useTranslations();
  const z = translations.useTranslations();
  const navigate = useNavigate();
  const { handleBulkPowerAction, bulkActionLoading } = useBulkPowerActions();
  const { data, loading, error, refetch, search, debouncedSearch, setSearch } = useSearchablePaginatedTable({
    queryKey: [...queryKeys.user.servers.all(), 'zeus'],
    fetcher: (_page, search) => loadServers('all', search),
  });

  useNodeUsage(data?.data);
  const presence = usePresence(data?.data);
  const servers = useMemo(
    () => (data?.data ?? []).filter((server) => tab === 'all' || presence.get(server.uuid) === tab),
    [data, presence, tab],
  );
  const waiting = tab !== 'all' && [...presence.values()].includes('unknown');

  const selection = useServerSelection(servers);
  const selectedCount = servers.filter((server) => selection.selected.has(server)).length;
  const allSelected = selectedCount > 0 && selectedCount === servers.length;

  const onBulkAction = async (action: z.infer<typeof serverPowerAction>) => {
    await handleBulkPowerAction(selection.selected.keys(), action);
    selection.clear();
  };

  const empty = () => {
    if (!data || waiting) return error && !data ? <ErrorState error={error} onRetry={refetch} /> : <Spinner.Centered />;
    if (debouncedSearch) return <NoItems />;
    if (tab === 'all' || data.total === 0) {
      return (
        <EmptyState
          icon={faServer}
          title={t('pages.account.home.empty.title', {})}
          description={t('pages.account.home.empty.description', {})}
        />
      );
    }
    return (
      <EmptyState
        icon={faServer}
        title={z.t(`servers.${tab}Empty`, {})}
        description={z.t(`servers.${tab}EmptyText`, {})}
      />
    );
  };

  return (
    <>
      <Group mb='md' wrap='nowrap' className='w-full md:w-fit'>
        <Checkbox
          aria-label={t('common.button.selectAll', {})}
          title={t('common.button.selectAll', {})}
          className='shrink-0'
          checked={allSelected}
          indeterminate={selectedCount > 0 && !allSelected}
          disabled={loading || servers.length === 0}
          onChange={(e) => selection.toggleMany(servers, e.currentTarget.checked)}
        />
        <TextInput
          placeholder={t('common.input.search', {})}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            const first = servers[0];
            if (e.key === 'Enter' && first && !loading && search === debouncedSearch) {
              e.preventDefault();
              navigate(`/server/${first.uuidShort}`);
            }
          }}
          className='flex-1 min-w-0 md:w-62.5'
        />
      </Group>

      {servers.length === 0 ? (
        empty()
      ) : (
        <div
          className={classNames(
            'gap-4 grid md:grid-cols-2',
            loading && 'opacity-50 pointer-events-none transition-opacity',
          )}
        >
          {servers.map((server) => (
            <ServerItem
              key={server.uuid}
              server={server}
              showContextMenu
              showForeignServerBadge
              isSelected={selection.selected.has(server.uuid)}
              onSelectionChange={(selected) => selection.toggle(server, selected)}
              onClick={(e) => selection.handleClick(server, e)}
              sKeyPressedRef={selection.sKeyPressedRef}
            />
          ))}
        </div>
      )}

      <ServerPowerActionBar
        selectedCount={selection.selected.size}
        onClear={selection.clear}
        onAction={onBulkAction}
        loading={bulkActionLoading}
      />
    </>
  );
}

function AdminHome() {
  const { t } = useTranslations();
  const z = translations.useTranslations();
  const { pathname } = useLocation();
  const tab = (Object.keys(LINKS) as Tab[]).find((key) => LINKS[key] === pathname) ?? 'online';

  return (
    <AccountContentContainer
      title={t('pages.account.home.title', {})}
      registry={window.extensionContext.extensionRegistry.pages.dashboard.home.containerAll}
    >
      <SubNavigation
        baseUrl='/'
        items={[
          { name: z.t('servers.online', {}), icon: faCircleCheck, link: LINKS.online },
          { name: z.t('servers.offline', {}), icon: faMoon, link: LINKS.offline },
          { name: z.t('servers.all', {}), icon: faServer, link: LINKS.all },
        ]}
      >
        <ServerList tab={tab} />
      </SubNavigation>
    </AccountContentContainer>
  );
}

/** Admins choose between online, offline and all servers of the panel. Everybody else has the stock tabs. */
export default function DashboardHome() {
  return useSeesAllServers() ? <AdminHome /> : <StockDashboardHome />;
}
