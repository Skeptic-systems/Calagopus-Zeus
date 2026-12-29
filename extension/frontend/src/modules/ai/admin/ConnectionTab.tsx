import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import translations from '../../../translations.ts';
import { type Bridge, getAccount, type Overview, queries } from '../api.ts';
import CopyButton from '../chat/CopyButton.tsx';
import Codex from './Codex.tsx';
import { useAction } from './useOverview.ts';

const INSTALL = 'sudo bash data/zeus-ai/setup/install.sh';
const LOGIN = 'codex login --device-auth';

/** From top to bottom: each part needs the one above it. */
export default function ConnectionTab({ overview, readOnly }: { overview: Overview; readOnly: boolean }) {
  const { bridge, build } = overview;
  return (
    <div className='za-stack'>
      <Service bridge={bridge} build={build} readOnly={readOnly} />
      {bridge && (
        <section className='zx-card'>
          <div className='zx-card-head'>
            <h2>Codex CLI</h2>
          </div>
          <div className='za-pad'>
            <Codex codex={bridge.codex} readOnly={readOnly} />
          </div>
        </section>
      )}
      {bridge?.codex.version && <AccountCard login={bridge.login} readOnly={readOnly} />}
    </div>
  );
}

function Command({ children }: { children: string }) {
  return (
    <div className='za-code'>
      <pre>{children}</pre>
      <CopyButton text={children} />
    </div>
  );
}

function Service({ bridge, build, readOnly }: { bridge: Bridge | null; build: string; readOnly: boolean }) {
  const z = translations.useTranslations();
  const { run, running } = useAction();
  const outdated = !!bridge && bridge.build !== build;

  return (
    <section className='zx-card'>
      <div className='zx-card-head'>
        <h2>{z.t('ai.service.title', {})}</h2>
        <span className='za-state' data-ok={bridge ? '' : undefined}>
          {z.t(bridge ? 'ai.service.running' : 'ai.service.missing', {})}
        </span>
      </div>
      <div className='za-pad'>
        {!bridge && (
          <>
            <p>{z.t('ai.service.install', {})}</p>
            <Command>{INSTALL}</Command>
            <p>{z.t('ai.service.installText', {})}</p>
          </>
        )}
        {bridge && (
          <>
            <p>
              {bridge.running > 0
                ? z.t('ai.service.busy', { count: bridge.running })
                : z.t('ai.service.idle', { url: bridge.panelUrl })}
            </p>
            {outdated && <p className='za-strong'>{z.t('ai.service.outdated', {})}</p>}
            {(outdated || bridge.running > 0) && (
              <div className='zx-actions'>
                {outdated && (
                  <button
                    type='button'
                    className='zx-button zx-button-main'
                    disabled={readOnly || !!running}
                    onClick={() => void run('bridge-update', z.t('ai.service.updated', {}))}
                  >
                    {z.t('ai.service.update', {})}
                  </button>
                )}
                {bridge.running > 0 && (
                  <button
                    type='button'
                    className='zx-button zx-danger'
                    disabled={readOnly || !!running}
                    onClick={() => void run('stop', z.t('ai.service.stopped', {}))}
                  >
                    {z.t('ai.service.stop', {})}
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function AccountCard({ login, readOnly }: { login: Bridge['login']; readOnly: boolean }) {
  const z = translations.useTranslations();
  const { run, running } = useAction();
  const [leaving, setLeaving] = useState(false);
  const pending = login.status === 'starting' || login.status === 'waiting';

  return (
    <section className='zx-card'>
      <div className='zx-card-head'>
        <h2>{z.t('ai.account.title', {})}</h2>
        <span className='za-state' data-ok={login.connected ? '' : undefined}>
          {z.t(login.connected ? 'ai.account.connected' : 'ai.account.missing', {})}
        </span>
      </div>
      <div className='za-pad'>
        {pending ? (
          <>
            {login.url && login.code ? (
              <>
                <p>{z.t('ai.account.open', {})}</p>
                <div className='za-login'>
                  <a className='zx-button zx-button-main' href={login.url} target='_blank' rel='noopener noreferrer'>
                    {z.t('ai.account.openPage', {})}
                  </a>
                  <strong>{login.code}</strong>
                  <CopyButton text={login.code} />
                </div>
                <p>{z.t('ai.account.deviceHint', {})}</p>
              </>
            ) : (
              <p>{z.t('ai.account.starting', {})}</p>
            )}
            <div className='zx-actions'>
              <button
                type='button'
                className='zx-button'
                disabled={readOnly || !!running}
                onClick={() => void run('login-cancel')}
              >
                {z.t('ai.account.cancel', {})}
              </button>
            </div>
          </>
        ) : login.connected ? (
          <>
            <AccountDetails />
            <div className='zx-actions'>
              <button
                type='button'
                className='zx-button zx-danger'
                disabled={readOnly || !!running}
                onClick={() => setLeaving(true)}
              >
                {z.t('ai.account.disconnect', {})}
              </button>
            </div>
          </>
        ) : (
          <>
            <p>{z.t('ai.account.text', {})}</p>
            {login.status === 'error' && login.error && <p className='za-error'>{login.error}</p>}
            <div className='zx-actions'>
              <button
                type='button'
                className='zx-button zx-button-main'
                disabled={readOnly || !!running}
                onClick={() => void run('login')}
              >
                {z.t('ai.account.connect', {})}
              </button>
            </div>
            <p>{z.t('ai.account.ssh', {})}</p>
            <Command>{LOGIN}</Command>
          </>
        )}
      </div>
      <ConfirmationModal
        opened={leaving}
        onClose={() => setLeaving(false)}
        title={z.t('ai.account.disconnect', {})}
        confirm={z.t('ai.account.disconnect', {})}
        onConfirmed={async () => {
          await run('logout');
          setLeaving(false);
        }}
      >
        {z.t('ai.account.disconnectText', {})}
      </ConfirmationModal>
    </section>
  );
}

function AccountDetails() {
  const z = translations.useTranslations();
  const { language } = useTranslations();
  const { data: account, isPending } = useQuery({
    queryKey: queries.account,
    queryFn: getAccount,
    refetchInterval: 60_000,
  });
  if (isPending) return <p>{z.t('ai.account.loading', {})}</p>;
  if (!account) return <p>{z.t('ai.account.unknown', {})}</p>;

  const span = (minutes: number | null) => {
    if (!minutes) return z.t('ai.account.limit', {});
    if (minutes >= 1440) return z.t('ai.account.days', { count: Math.round(minutes / 1440) });
    return z.t('ai.account.hours', { count: Math.round(minutes / 60) });
  };

  return (
    <>
      <p>
        {[account.email, account.plan && z.t('ai.account.plan', { plan: account.plan })].filter(Boolean).join(' · ') ||
          account.type ||
          z.t('ai.account.unknown', {})}
      </p>
      {account.limits.map((limit) => (
        <div className='za-limit' key={limit.minutes ?? 0}>
          <span>{span(limit.minutes)}</span>
          <progress max={100} value={limit.used} aria-label={span(limit.minutes)} />
          <span>
            {z.t('ai.account.used', { percent: Math.round(limit.used) })}
            {limit.resetsAt &&
              ` · ${z.t('ai.account.resets', {
                time: new Date(limit.resetsAt * 1000).toLocaleString(language, {
                  weekday: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                }),
              })}`}
          </span>
        </div>
      ))}
    </>
  );
}
