import type { Bridge } from '../api.ts';
import translations from '../../../translations.ts';
import { useAction } from './useOverview.ts';

/** The installed version of Codex and the way to another one. */
export default function Codex({ codex, readOnly }: { codex: Bridge['codex']; readOnly: boolean }) {
  const z = translations.useTranslations();
  const { run, running } = useAction();
  const { version, latest, outdated, previous, install, managed, path } = codex;
  const busy = install.status === 'running';
  const percent = install.total > 0 ? Math.round((install.done / install.total) * 100) : null;

  return (
    <>
      <p className={outdated ? 'za-strong' : undefined}>
        {!version
          ? z.t('ai.codex.none', {})
          : outdated
            ? z.t('ai.codex.outdated', { version, latest: latest ?? '' })
            : z.t('ai.codex.current', { version })}
      </p>
      {version && !managed && <p>{z.t('ai.codex.foreign', { path: path ?? '' })}</p>}
      {busy && (
        <div className='za-limit'>
          <span>{z.t('ai.codex.installing', { version: install.version ?? '' })}</span>
          <progress max={100} value={percent ?? undefined} aria-label={z.t('ai.codex.installing', { version: '' })} />
          <span>{percent === null ? '' : `${percent} %`}</span>
        </div>
      )}
      {install.status === 'error' && install.error && (
        <p className='za-error' role='alert'>
          {install.error}
        </p>
      )}
      <div className='zx-actions'>
        {(outdated || !version) && (
          <button
            type='button'
            className='zx-button zx-button-main'
            disabled={readOnly || busy || !!running}
            onClick={() => void run('codex-install')}
          >
            {version ? z.t('ai.codex.update', { version: latest ?? '' }) : z.t('ai.codex.install', {})}
          </button>
        )}
        <button
          type='button'
          className='zx-button'
          disabled={readOnly || busy || !!running}
          onClick={() => void run('codex-check', z.t('ai.codex.checked', {}))}
        >
          {z.t('ai.codex.check', {})}
        </button>
        {previous && (
          <button
            type='button'
            className='zx-button'
            disabled={readOnly || busy || !!running}
            onClick={() => void run('codex-rollback', z.t('ai.codex.rolledBack', { version: previous }))}
          >
            {z.t('ai.codex.rollback', { version: previous })}
          </button>
        )}
      </div>
    </>
  );
}
