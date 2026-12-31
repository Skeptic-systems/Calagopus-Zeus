import { faWandMagicSparkles } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { httpErrorToHuman } from '@/api/axios.ts';
import Button from '@/elements/buttons/Button.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useServerStore } from '@/stores/server.ts';
import translations from '../translations.ts';
import { createDefaults, type Defaults, getDefaults } from './api.ts';
import '../../../../../core/frontend/ui/ui.css';
import './schedules.css';

function Plan({ defaults }: { defaults: Defaults }) {
  const z = translations.useTranslations();
  const missing = defaults.schedules.filter((schedule) => !schedule.exists);
  const when = (hours: number[]) =>
    hours.length > 2
      ? z.t('schedules.hourly', { hours: String(24 / hours.length) })
      : z.t('schedules.daily', { times: hours.map((hour) => `${String(hour).padStart(2, '0')}:00`).join(', ') });

  const notes = [];
  if (missing.length === 0) notes.push(z.t('schedules.again', {}));
  else {
    if (defaults.chat === 'console' || defaults.chat === 'remote') notes.push(z.t('schedules.warned', {}));
    else if (defaults.chat === 'closed') notes.push(z.t('schedules.closed', {}));
    else if (!defaults.whileOffline) notes.push(z.t('schedules.silent', {}));
    if (!defaults.whileOffline) notes.push(z.t('schedules.offline', {}));
    if (defaults.others > 0) notes.push(z.t('schedules.stay', {}));
    if (defaults.keep === 0 && missing.some(({ kind }) => kind === 'backup')) notes.push(z.t('schedules.full', {}));
    else notes.push(z.t('schedules.edit', {}));
  }

  return (
    <div className='zx zd-plan'>
      <ul className='zd-list'>
        {defaults.schedules.map(({ kind, hours, exists }) => (
          <li key={kind}>
            <b>{kind === 'restart' ? z.t('schedules.restart', {}) : z.t('schedules.backup', {})}</b>
            <span>
              {exists ? z.t('schedules.exists', {}) : when(hours)}
              {!exists && kind === 'backup' && defaults.keep > 0 && (
                <small>{z.t('schedules.keep', { count: String(defaults.keep) })}</small>
              )}
            </span>
          </li>
        ))}
      </ul>
      {notes.map((note) => (
        <p key={note}>{note}</p>
      ))}
    </div>
  );
}

export default function DefaultsButton() {
  const z = translations.useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const server = useServerStore((state) => state.server);
  const updateServer = useServerStore((state) => state.updateServer);
  const canCreate = useServerCan('schedules.create');
  const [opened, setOpened] = useState(false);
  const { data: defaults, error } = useQuery({
    queryKey: ['zeus', 'schedules', server.uuid],
    queryFn: () => getDefaults(server.uuid),
    enabled: opened,
    // The schedules may have changed since the last time.
    staleTime: 0,
    gcTime: 0,
  });
  if (!canCreate) return null;

  const close = () => setOpened(false);
  const done = defaults?.schedules.every((schedule) => schedule.exists) ?? false;
  const create = async () => {
    if (!defaults || done) return close();
    const { backupLimit } = await createDefaults(server.uuid);
    updateServer({ featureLimits: { ...server.featureLimits, backups: backupLimit } });
    await queryClient.invalidateQueries({ queryKey: queryKeys.server(server.uuid).schedules.all() });
    addToast(z.t('schedules.created', {}), 'success');
    close();
  };

  return (
    <>
      <Button
        variant='default'
        leftSection={<FontAwesomeIcon icon={faWandMagicSparkles} />}
        onClick={() => setOpened(true)}
      >
        {z.t('schedules.button', {})}
      </Button>
      <ConfirmationModal
        opened={opened}
        onClose={close}
        title={z.t('schedules.title', {})}
        confirm={defaults && !done ? z.t('schedules.create', {}) : undefined}
        confirmColor='blue'
        onConfirmed={create}
      >
        {defaults ? <Plan defaults={defaults} /> : error ? httpErrorToHuman(error) : <Spinner.Centered />}
      </ConfirmationModal>
    </>
  );
}
