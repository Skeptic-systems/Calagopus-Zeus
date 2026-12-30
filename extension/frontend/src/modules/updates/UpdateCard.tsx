import { faCloudArrowDown } from '@fortawesome/free-solid-svg-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { axiosInstance, httpErrorToHuman } from '@/api/axios.ts';
import TitleCard from '@/elements/data-display/TitleCard.tsx';
import StatusLine from '@/elements/feedback/StatusLine.tsx';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useAdminStore } from '@/stores/admin.tsx';
import translations from '../../translations.ts';
import '../../core/ui/ui.css';
import './updates.css';

/** What the names of all extensions of Zeus start with. */
const FAMILY = 'dev.skeptic.zeus';
const INSTALLER =
  'curl -fsSL https://raw.githubusercontent.com/Skeptic-systems/Calagopus-Zeus/main/install.sh | sudo bash';
const STEPS = ['queued', 'downloading', 'building', 'restarting'] as const;

interface Status {
  version: string;
  builder: 'container' | 'host' | 'nobody';
  progress: { state: 'running' | 'done' | 'failed'; step: string; message: string | null } | null;
}

const queryKey = ['zeus', 'updates'];

export default function UpdateCard({ packageName }: { packageName: string }) {
  const { user } = useAuth();
  const canManage = useAdminCan('extensions.manage');
  return canManage && user?.admin ? <Card packageName={packageName} /> : null;
}

function Card({ packageName }: { packageName: string }) {
  const address = `/api/admin/zeus/updates/${packageName}`;
  const z = translations.useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const found = useAdminStore((state) => {
    const family = Object.entries(state.updateInformation?.extensions ?? {})
      .filter(([name]) => name.startsWith(FAMILY))
      .map(([, info]) => info);
    return family.find((info) => info.type === 'update_available') ?? family.find((info) => info.type === 'error');
  });
  const [starting, setStarting] = useState(false);
  const { data } = useQuery({
    queryKey,
    queryFn: async () => (await axiosInstance.get<Status>(address)).data,
    // The panel is away for a moment while it restarts, so a failed request is no reason to stop.
    refetchInterval: ({ state }) => (state.data?.progress?.state === 'running' ? 3000 : 30_000),
  });

  const loaded = useRef<string>(undefined);
  useEffect(() => {
    if (!data) return;
    loaded.current ??= data.version;
    // The page is still the one of the old version.
    if (loaded.current !== data.version) window.location.reload();
  }, [data]);

  if (!data) return null;
  const { progress, builder, version } = data;
  const update = found?.type === 'update_available' && found.latestVersion !== version ? found : null;
  const unknown = found?.type === 'error';
  const running = progress?.state === 'running';
  const step = STEPS.find((name) => name === progress?.step) ?? 'building';

  const install = async () => {
    setStarting(true);
    try {
      await axiosInstance.post(address);
      await queryClient.invalidateQueries({ queryKey });
    } catch (err) {
      addToast(httpErrorToHuman(err), 'error');
    } finally {
      setStarting(false);
    }
  };

  return (
    <TitleCard title='Zeus' icon={faCloudArrowDown} className='break-inside-avoid'>
      <div className='zx zu-card'>
        <StatusLine status={update || running || unknown ? 'warning' : 'ok'}>
          {running
            ? z.t(`updates.step.${step}`, {})
            : update
              ? z.t('updates.available', { version: update.latestVersion, current: version })
              : z.t(unknown ? 'updates.unknown' : 'updates.current', { version })}
        </StatusLine>
        {running && <p>{z.t('updates.patience', {})}</p>}
        {!running && update && (
          <>
            {update.changes.length > 0 && (
              <ul>
                {update.changes.map((change) => (
                  <li key={change}>{change}</li>
                ))}
              </ul>
            )}
            {progress?.state === 'failed' && (
              <p className='zx-danger'>{progress.message ?? z.t('updates.failed', {})}</p>
            )}
            {builder === 'nobody' ? (
              <>
                <p>{z.t('updates.manual', {})}</p>
                <code>{INSTALLER}</code>
              </>
            ) : (
              <div className='zx-actions'>
                <button
                  type='button'
                  className='zx-button zx-button-main'
                  disabled={starting}
                  onClick={() => void install()}
                >
                  {z.t('updates.install', {})}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </TitleCard>
  );
}
