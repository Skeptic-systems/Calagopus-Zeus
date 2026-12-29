import { NavLink } from 'react-router';
import type { AiStatus, ChatServer } from '../api.ts';
import translations from '../../../translations.ts';

/** An empty chat: a greeting, or what is still missing before it can start. */
export default function Setup({ status, server }: { status: AiStatus; server: ChatServer | null }) {
  const z = translations.useTranslations();

  const missing = !status.enabled
    ? 'off'
    : !status.running
      ? 'service'
      : !status.installed
        ? 'codex'
        : !status.connected
          ? 'account'
          : null;

  if (!missing) {
    return (
      <div className='za-blank'>
        <h2>{server ? z.t('ai.chat.helloServer', { name: server.name }) : z.t('ai.chat.hello', {})}</h2>
        <p>{z.t(server ? 'ai.chat.helloServerText' : 'ai.chat.helloText', {})}</p>
      </div>
    );
  }
  if (!status.admin) {
    return (
      <div className='za-blank'>
        <h2>{z.t('ai.setup.userTitle', {})}</h2>
        <p>{z.t('ai.setup.userText', {})}</p>
      </div>
    );
  }
  return (
    <div className='za-blank'>
      <h2>{z.t(`ai.setup.${missing}`, {})}</h2>
      <p>{z.t(`ai.setup.${missing}Text`, {})}</p>
      <NavLink
        to={missing === 'off' ? '/admin/ai?tab=settings' : '/admin/ai?tab=connection'}
        className='zx-button zx-button-main'
      >
        {z.t('ai.setup.open', {})}
      </NavLink>
    </div>
  );
}
