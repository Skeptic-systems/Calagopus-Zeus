import type { z } from 'zod';
import { faPlay, faRotateRight, faSkull, faStop } from '@fortawesome/free-solid-svg-icons';
import type { ContextMenuItem } from '@/elements/overlays/ContextMenu.tsx';
import type { serverPowerAction, serverSchema } from '@/lib/schemas/server/server.ts';
import { useBulkPowerActions } from '@/plugins/server/useBulkPowerActions.ts';
import { useServerStats } from '@/plugins/server/useServerStats.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

type Server = z.infer<typeof serverSchema>;
type PowerAction = z.infer<typeof serverPowerAction>;

/**
 * State and power actions of a server outside of its own pages, with the same rules as the server
 * card of the panel. For the server cards of themes.
 */
export function useServerMenu(server: Server, onKill: () => void) {
  const { t } = useTranslations();
  const { user } = useAuth();
  const stats = useServerStats(server);
  const { handleBulkPowerAction, bulkActionLoading } = useBulkPowerActions();

  const state = stats?.state;
  const blocked = !!server.status || server.isSuspended || server.isTransferring || server.nodeMaintenanceEnabled;
  const busy = bulkActionLoading !== null;

  const permissions = [...server.permissions, ...(user?.role?.serverPermissions ?? [])];
  const can = (permission: string) => permissions.includes('*') || permissions.includes(permission);
  const run = (action: PowerAction) => handleBulkPowerAction([server.uuid], action);

  const items: ContextMenuItem[] = [
    {
      type: 'action',
      icon: faPlay,
      label: t('common.enum.serverPowerAction.start', {}),
      color: 'gray',
      canAccess: can('control.start'),
      disabled: blocked || busy || state !== 'offline',
      onClick: () => run('start'),
    },
    {
      type: 'action',
      icon: faRotateRight,
      label: t('common.enum.serverPowerAction.restart', {}),
      canAccess: can('control.restart'),
      disabled: blocked || busy || !state,
      onClick: () => run('restart'),
    },
    {
      type: 'action',
      icon: faStop,
      label: t('common.enum.serverPowerAction.stop', {}),
      color: 'red',
      canAccess: can('control.stop'),
      disabled: blocked || busy || !state || state === 'offline',
      onClick: () => run('stop'),
    },
    {
      type: 'action',
      icon: faSkull,
      label: t('common.enum.serverPowerAction.kill', {}),
      color: 'red',
      hidden: state !== 'stopping',
      canAccess: can('control.stop'),
      disabled: blocked || busy,
      onClick: onKill,
    },
  ];

  return {
    stats,
    state,
    blocked,
    busy,
    items,
    canStart: can('control.start') && !blocked && state === 'offline',
    run,
  };
}
