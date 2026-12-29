import { memo, useMemo } from 'react';
import type { LiveRun } from './useRun.ts';
import translations from '../../../translations.ts';
import { type AiMessage, imageUrl, type Item, type ItemOf, type Message, type UserMessage } from '../api.ts';
import ApprovalCard from './ApprovalCard.tsx';
import Steps, { type StepItem } from './Steps.tsx';
import Text from './Text.tsx';

interface MessageProps {
  chat: string;
  message: Message;
  live: LiveRun | null;
  admin: boolean;
  /** The chat belongs to somebody else. */
  foreign: boolean;
}

export default memo(function MessageView({ chat, message, live, admin, foreign }: MessageProps) {
  return message.role === 'user' ? (
    <Question chat={chat} message={message} foreign={foreign} />
  ) : (
    <Answer message={message} live={live} admin={admin} />
  );
});

function Question({ chat, message, foreign }: { chat: string; message: UserMessage; foreign: boolean }) {
  const z = translations.useTranslations();
  return (
    <article className='za-question' data-admin={message.admin || undefined}>
      {(foreign || message.admin) && (
        <header>{message.admin ? z.t('ai.chat.byAdmin', { name: message.actor }) : message.actor}</header>
      )}
      {message.images.length > 0 && (
        <div className='za-pictures'>
          {message.images.map((image) => (
            <a key={image} href={imageUrl(chat, image)} target='_blank' rel='noreferrer'>
              <img src={imageUrl(chat, image)} alt={z.t('ai.chat.image', {})} loading='lazy' />
            </a>
          ))}
        </div>
      )}
      {message.text && <p>{message.text}</p>}
    </article>
  );
}

type Part = ItemOf<'agent_message'> | ItemOf<'approval'> | { id: string; type: 'steps'; steps: StepItem[] };

/** What was said and asked stays visible, everything between it is folded into one line. */
function toParts(items: readonly Item[]): Part[] {
  const parts: Part[] = [];
  for (const item of items) {
    if (item.type === 'tool_call') continue;
    if (item.type === 'agent_message' || item.type === 'approval') {
      parts.push(item as Part);
      continue;
    }
    const last = parts.at(-1);
    if (last?.type === 'steps') last.steps.push(item as StepItem);
    else parts.push({ id: `steps-${item.id}`, type: 'steps', steps: [item as StepItem] });
  }
  return parts;
}

function Answer({ message, live, admin }: { message: AiMessage; live: LiveRun | null; admin: boolean }) {
  const z = translations.useTranslations();
  const items = live && live.items.length >= message.items.length ? live.items : message.items;
  const parts = useMemo(() => toParts(items), [items]);
  const running = message.status === 'running';
  const last = parts.at(-1);
  const waiting = last?.type === 'approval' && last.status === 'waiting';
  const hint = live?.error;

  return (
    <article className='za-answer'>
      {parts.map((part) => {
        if (part.type === 'steps') return <Steps key={part.id} steps={part.steps} active={running && part === last} />;
        if (part.type === 'approval') return <ApprovalCard key={part.id} item={part} admin={admin} />;
        return <Text key={part.id}>{part.text ?? ''}</Text>;
      })}
      {running && last?.type !== 'steps' && !waiting && (
        <p className='za-working' role='status'>
          <i className='zx-diamond' aria-hidden='true' />
          {z.t('ai.chat.thinking', {})}
        </p>
      )}
      {running && hint && <p className='za-note'>{hint}</p>}
      {message.status === 'cancelled' && <p className='za-note'>{z.t('ai.chat.stopped', {})}</p>}
      {message.status === 'error' && (
        <div className='za-error' role='alert'>
          <b>{z.t('ai.chat.failed', {})}</b>
          {message.error && <p>{message.error}</p>}
        </div>
      )}
    </article>
  );
}
