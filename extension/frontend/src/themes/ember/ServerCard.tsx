import type { MouseEvent, ReactNode } from 'react';
import {
  faAdd,
  faBan,
  faCheck,
  faCopy,
  faEllipsisVertical,
  faInfoCircle,
  faMinus,
  faPeopleGroup,
  faPlay,
  faTriangleExclamation,
  faUser,
  faUsers,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import classNames from 'classnames';
import { NavLink } from 'react-router';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import CopyOnClick from '@/elements/CopyOnClick.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import ContextMenu from '@/elements/overlays/ContextMenu.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import ServerAddGroupModal from '@/elements/servers/modals/ServerAddGroupModal.tsx';
import RedactedText from '@/elements/typography/RedactedText.tsx';
import { formatAllocation, serverStatusInfo } from '@/lib/domain/server.ts';
import { bytesToString, mbToBytes } from '@/lib/format/size.ts';
import { useIsOtherServersPage } from '@/plugins/server/useIsOtherServersPage.ts';
import { useServerStatsUnavailable } from '@/plugins/server/useServerStats.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useUserStore } from '@/stores/user.ts';
import type { ServerCardProps } from '../../core/types.ts';
import { useEggLook } from '../../core/eggs.ts';
import { useLook } from '../../core/look.ts';
import { usePlayerCount } from '../../core/players.ts';
import { useServerMenu } from '../../core/useServerMenu.tsx';
import { SceneCanvas } from '../../scenes/ui/index.tsx';
import translations from '../../translations.ts';
import { percent, sizePair, TIGHT } from './format.ts';
import Meter from './Meter.tsx';

/** Buttons live inside of the link to the server and must not open it. */
const only = (action: (event: MouseEvent<HTMLElement>) => void) => (event: MouseEvent<HTMLElement>) => {
  event.preventDefault();
  event.stopPropagation();
  action(event);
};

function Metric({ label, value, limit, share }: { label: string; value: string; limit: string; share: number }) {
  const tight = share >= TIGHT;
  return (
    <div className='zeus-metric' data-tight={tight || undefined}>
      <dt>{label}</dt>
      <dd>
        <b>{value}</b> <span>/ {limit}</span>
      </dd>
      <Meter value={share} tone={tight ? 'var(--z-amber)' : undefined} />
    </div>
  );
}

export default function ServerCard({
  server,
  to,
  showGroupAddButton = false,
  showForeignServerBadge = false,
  showContextMenu = false,
  onGroupRemove,
  isSelected = false,
  onSelectionChange,
  onClick,
  showSelection = true,
  sKeyPressedRef,
}: ServerCardProps) {
  const { t } = useTranslations();
  const z = translations.useTranslations();
  const look = useLook();
  const serverGroups = useUserStore((state) => state.serverGroups);
  const isOtherServersPage = useIsOtherServersPage();
  const unavailable = useServerStatsUnavailable(server);
  const modals = useModalState<'add-group' | 'kill'>();
  const { stats, state, busy, items, canStart, run } = useServerMenu(server, () => modals.open('kill'));
  const egg = useEggLook(server.egg);

  const on = state === 'running' || state === 'starting';
  const count = usePlayerCount(server.uuid, state === 'running');
  const freeGroups = serverGroups.filter((group) => !group.serverOrder.includes(server.uuid));
  const ungrouped = !isOtherServersPage && freeGroups.length === serverGroups.length;
  const address = server.allocation ? formatAllocation(server.allocation) : null;

  let notice: { icon: ReactNode; text: string } | null = null;
  const blocked = <FontAwesomeIcon icon={faBan} />;
  if (server.isSuspended) notice = { icon: blocked, text: t('common.server.state.suspended', {}) };
  else if (server.isTransferring)
    notice = { icon: <Spinner size={14} />, text: t('common.server.state.transferring', {}) };
  else if (server.nodeMaintenanceEnabled)
    notice = { icon: blocked, text: t('common.server.state.nodeMaintenance', {}) };
  else if (server.status) {
    const status = serverStatusInfo[server.status];
    notice = {
      icon: status.failed ? <FontAwesomeIcon icon={faTriangleExclamation} /> : <Spinner size={14} />,
      text: status.label(),
    };
  } else if (!stats && unavailable) {
    notice = {
      icon: <FontAwesomeIcon icon={faTriangleExclamation} />,
      text: t('common.server.state.resourcesUnavailable', {}),
    };
  }

  const badge = (
    <span className='zeus-state' data-state={notice ? 'notice' : (state ?? 'unknown')}>
      <i aria-hidden='true' />
      {state ? t(`common.enum.serverState.${state}`, {}) : notice ? '–' : z.t('card.waiting', {})}
    </span>
  );

  const unlimited = t('common.unlimited', {});
  const metrics = () => {
    if (!stats) return null;
    const { cpu, memory, disk } = server.limits;
    const memoryPair = sizePair(stats.memoryBytes, mbToBytes(memory));
    const diskPair = sizePair(stats.diskBytes, mbToBytes(disk));
    const pairText = (pair: typeof memoryPair) =>
      pair.limit?.endsWith(pair.unit) ? pair.value : `${pair.value} ${pair.unit}`;
    return (
      <dl className='zeus-metrics'>
        <Metric
          label={z.t('totals.cpu', {})}
          value={percent(stats.cpuAbsolute)}
          limit={cpu > 0 ? percent(cpu) : unlimited}
          share={cpu > 0 ? stats.cpuAbsolute / cpu : 0}
        />
        <Metric
          label={z.t('totals.memory', {})}
          value={pairText(memoryPair)}
          limit={memoryPair.limit ?? unlimited}
          share={memory > 0 ? stats.memoryBytes / mbToBytes(memory) : 0}
        />
        <Metric
          label={z.t('totals.disk', {})}
          value={pairText(diskPair)}
          limit={diskPair.limit ?? unlimited}
          share={disk > 0 ? stats.diskBytes / mbToBytes(disk) : 0}
        />
      </dl>
    );
  };

  const foot = notice ? (
    <p className='zeus-card-notice'>
      {notice.icon}
      {notice.text}
    </p>
  ) : state === 'offline' ? (
    <div className='zeus-card-off'>
      <span>{stats ? z.t('card.used', { value: bytesToString(stats.diskBytes, 1) }) : z.t('card.stopped', {})}</span>
      {canStart && (
        <button type='button' className='zeus-button' disabled={busy} onClick={only(() => run('start'))}>
          <FontAwesomeIcon icon={faPlay} />
          {t('common.enum.serverPowerAction.start', {})}
        </button>
      )}
    </div>
  ) : (
    (metrics() ?? <p className='zeus-card-notice'>{z.t('card.waiting', {})}</p>)
  );

  return (
    <>
      <ServerAddGroupModal server={server} {...modals.bind('add-group')} />
      <ConfirmationModal
        {...modals.bind('kill')}
        title={t('pages.server.console.power.modal.forceStop.title', {})}
        confirm={t('common.button.continue', {})}
        onConfirmed={() => run('kill')}
      >
        {t('pages.server.console.power.modal.forceStop.content', {}).md()}
      </ConfirmationModal>

      <ContextMenu enabled={showContextMenu} items={items}>
        {({ items: menuItems, openMenu }) => (
          <div
            className='zeus-card-slot'
            onClick={onClick}
            onContextMenu={(event) => {
              event.preventDefault();
              openMenu(event.clientX, event.clientY);
            }}
          >
            <NavLink
              to={to ?? `/server/${server.uuidShort}`}
              className={classNames('zeus-card', `zeus-card-${look.cards}`)}
              data-on={on || undefined}
              data-selected={isSelected || undefined}
              data-zeus-part='cards'
              style={{ '--tone': egg?.tone } as React.CSSProperties}
              onClick={(event) => {
                if (sKeyPressedRef?.current) event.preventDefault();
              }}
            >
              <div className='zeus-card-picture'>
                {egg && (
                  <SceneCanvas scene={egg.scene} tone={egg.tone} picture={egg.picture} on={on} moving={look.motion} />
                )}
                <span className='zeus-chip zeus-card-egg'>
                  <i className='zeus-diamond' aria-hidden='true' />
                  <span>{server.egg.name}</span>
                </span>
              </div>

              <div className='zeus-card-head'>
                <h3 title={server.name}>
                  <span>{server.name}</span>
                  {showForeignServerBadge && !server.isOwner && (
                    <Tooltip label={t('pages.account.home.tooltip.foreign', {})}>
                      <FontAwesomeIcon icon={faUsers} />
                    </Tooltip>
                  )}
                  {server.team && (
                    <Tooltip label={t('pages.account.home.tooltip.team', { team: server.team.name })}>
                      <FontAwesomeIcon icon={faPeopleGroup} />
                    </Tooltip>
                  )}
                  {ungrouped && serverGroups.length > 0 && (
                    <Tooltip label={t('pages.account.home.tooltip.noGroup', {})}>
                      <FontAwesomeIcon icon={faInfoCircle} />
                    </Tooltip>
                  )}
                </h3>
                <p className='zeus-card-address' onClick={(event) => address && event.preventDefault()}>
                  {address ? (
                    <CopyOnClick content={address} className='zeus-copy'>
                      <span>
                        <RedactedText value={address} />
                      </span>
                      <FontAwesomeIcon icon={faCopy} title={z.t('card.copy', {})} />
                    </CopyOnClick>
                  ) : (
                    t('common.server.noAllocation', {})
                  )}
                </p>
              </div>

              <div className='zeus-card-foot'>{foot}</div>
              {badge}
              {count && (
                <span className='zeus-chip zeus-card-players' title={z.t('card.players', {})}>
                  <FontAwesomeIcon icon={faUser} />
                  {count.players}
                  <small>/ {count.max}</small>
                </span>
              )}

              <div className='zeus-card-tools'>
                {showGroupAddButton && freeGroups.length > 0 && (
                  <Tooltip label={t('pages.account.home.tooltip.addToGroup', {})}>
                    <ActionIcon variant='subtle' color='gray' onClick={only(() => modals.open('add-group'))}>
                      <FontAwesomeIcon icon={faAdd} />
                    </ActionIcon>
                  </Tooltip>
                )}
                {onGroupRemove && (
                  <Tooltip label={t('pages.account.home.tooltip.removeFromGroup', {})}>
                    <ActionIcon variant='subtle' color='gray' onClick={only(() => onGroupRemove())}>
                      <FontAwesomeIcon icon={faMinus} />
                    </ActionIcon>
                  </Tooltip>
                )}
                {showSelection && (
                  <Tooltip label={z.t(isSelected ? 'card.deselect' : 'card.select', {})}>
                    <button
                      type='button'
                      className='zeus-select'
                      aria-pressed={isSelected}
                      aria-label={z.t(isSelected ? 'card.deselect' : 'card.select', {})}
                      onClick={only(() => onSelectionChange?.(!isSelected))}
                    >
                      <FontAwesomeIcon icon={faCheck} />
                    </button>
                  </Tooltip>
                )}
                {showContextMenu && menuItems.some((item) => !item.hidden && item.canAccess !== false) && (
                  <Tooltip label={t('common.form.powerAction', {})}>
                    <ActionIcon
                      variant='subtle'
                      color='gray'
                      loading={busy}
                      onClick={only((event) => {
                        const box = event.currentTarget.getBoundingClientRect();
                        openMenu(box.left, box.bottom);
                      })}
                    >
                      <FontAwesomeIcon icon={faEllipsisVertical} />
                    </ActionIcon>
                  </Tooltip>
                )}
              </div>
            </NavLink>
          </div>
        )}
      </ContextMenu>
    </>
  );
}
