import { NavLink } from 'react-router';
import TitleCard from '@/elements/data-display/TitleCard.tsx';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import translations from '../../translations.ts';
import { AI_ICON } from '../status.tsx';
import Codex from './Codex.tsx';
import { useAction, useOverview } from './useOverview.ts';
import '../../../../../../core/frontend/ui/ui.css';
import '../ai.css';

/** Codex and the service on the host, next to the updates of the panel and Wings. */
export default function UpdateCard() {
  const canRead = useAdminCan('zeus-ai.read');
  return canRead ? <Card /> : null;
}

function Card() {
  const z = translations.useTranslations();
  const canUpdate = useAdminCan('zeus-ai.update');
  const { data } = useOverview();
  const { run, running } = useAction();
  if (!data) return null;
  const { bridge, build } = data;

  return (
    <TitleCard title={z.t('ai.updates.title', {})} icon={AI_ICON} className='break-inside-avoid'>
      <div className='zx za-update'>
        {bridge ? (
          <>
            <Codex codex={bridge.codex} readOnly={!canUpdate} />
            {bridge.build !== build && (
              <>
                <p className='za-strong'>{z.t('ai.service.outdated', {})}</p>
                <div className='zx-actions'>
                  <button
                    type='button'
                    className='zx-button zx-button-main'
                    disabled={!canUpdate || !!running}
                    onClick={() => void run('bridge-update', z.t('ai.service.updated', {}))}
                  >
                    {z.t('ai.service.update', {})}
                  </button>
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <p>{z.t('ai.updates.missing', {})}</p>
            <div className='zx-actions'>
              <NavLink to='/admin/ai?tab=connection' className='zx-button'>
                {z.t('ai.setup.open', {})}
              </NavLink>
            </div>
          </>
        )}
      </div>
    </TitleCard>
  );
}
