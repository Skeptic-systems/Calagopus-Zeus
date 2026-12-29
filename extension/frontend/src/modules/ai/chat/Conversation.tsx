import { faArrowDown, faChevronLeft } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import Spinner from '@/elements/feedback/Spinner.tsx';
import { useAuth } from '@/providers/AuthProvider.tsx';
import translations from '../../../translations.ts';
import {
  type AiStatus,
  cancelRun,
  type ChatServer,
  createChat,
  deleteChat,
  getChat,
  problem,
  queries,
  sendMessage,
} from '../api.ts';
import Composer, { type Draft } from './Composer.tsx';
import MessageView from './MessageView.tsx';
import Setup from './Setup.tsx';
import { useRun } from './useRun.ts';

interface ConversationProps {
  /** Nothing while the chat does not exist yet. It is created with the first message. */
  id: string | null;
  status: AiStatus;
  /** Chosen for new chats. */
  server: ChatServer | null;
  onOpen: (chat: string | null) => void;
}

export default function Conversation({ id, status, server: preset, onOpen }: ConversationProps) {
  const z = translations.useTranslations();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: chat, error: loadError } = useQuery({
    queryKey: queries.chat(id ?? ''),
    queryFn: () => getChat(id ?? ''),
    enabled: !!id,
    // Somebody else can write in here too.
    refetchInterval: (query) => (query.state.data?.active_run ? false : 5000),
    retry: 1,
  });
  const live = useRun(chat?.id, chat?.active_run);

  // Unknown until somebody picks a server here: then it is the one the chat already has.
  const [picked, setPicked] = useState<ChatServer | null | undefined>(id ? undefined : preset);
  const server = picked === undefined ? (chat?.server ?? null) : picked;
  const [error, setError] = useState<string | null>(null);

  const ready = !!status.running && !!status.installed && !!status.connected && !!status.enabled;
  const foreign = !!chat && chat.owner_id !== user?.uuid;
  const messages = chat?.messages ?? [];
  const { scroller, onScroll, away, toEnd } = useStickToEnd(messages.length, live);

  const send = async (draft: Draft): Promise<boolean> => {
    setError(null);
    const target = id ?? (await createChat().catch((err) => void setError(problem(err))))?.id;
    if (!target) return false;
    try {
      const sent = await sendMessage(target, { ...draft, server: server?.uuid ?? null });
      queryClient.setQueryData(queries.chat(target), sent);
      void queryClient.invalidateQueries({ queryKey: queries.chats });
      toEnd();
      if (!id) onOpen(target);
      return true;
    } catch (err) {
      setError(problem(err));
      if (!id) void deleteChat(target).catch(() => undefined);
      return false;
    }
  };

  const stop = async () => {
    if (!chat?.active_run) return;
    try {
      await cancelRun(chat.active_run);
    } catch (err) {
      setError(problem(err));
    }
  };

  const last = messages.at(-1);
  const byAdmin = last?.role === 'assistant' && last.elevated;

  return (
    <section className='za-main'>
      <header>
        <button
          type='button'
          className='za-icon za-back'
          aria-label={z.t('ai.chat.chats', {})}
          onClick={() => onOpen(null)}
        >
          <FontAwesomeIcon icon={faChevronLeft} />
        </button>
        <h1>{chat?.title || z.t('ai.chat.new', {})}</h1>
        {foreign && <span className='za-owner'>{z.t('ai.chat.chatOf', { name: chat.owner_name })}</span>}
      </header>

      <div className='za-scroll' ref={scroller} onScroll={onScroll}>
        {id && !chat ? (
          loadError ? (
            <p className='za-blank'>{problem(loadError)}</p>
          ) : (
            <Spinner.Centered />
          )
        ) : messages.length > 0 ? (
          <div className='za-messages'>
            {messages.map((message, at) => (
              <MessageView
                key={message.role === 'assistant' ? message.run : `${at}`}
                chat={chat?.id ?? ''}
                message={message}
                live={message.role === 'assistant' && message.run === live?.id ? live : null}
                admin={!!status.admin}
                foreign={foreign}
              />
            ))}
          </div>
        ) : (
          <Setup status={status} server={server} />
        )}
      </div>

      <footer>
        {away && (
          <button type='button' className='za-icon za-end' aria-label={z.t('ai.chat.toEnd', {})} onClick={toEnd}>
            <FontAwesomeIcon icon={faArrowDown} />
          </button>
        )}
        {error && (
          <p className='za-error' role='alert'>
            {error}
          </p>
        )}
        {messages.length > 0 && !ready && <p className='za-error'>{z.t('ai.setup.paused', {})}</p>}
        <Composer
          draftKey={id ?? `new-${preset?.uuid ?? ''}`}
          disabled={!ready || (!!id && !chat)}
          running={!!chat?.active_run}
          stoppable={!byAdmin || !!status.admin}
          images={!!status.images}
          server={server}
          onServer={setPicked}
          onSend={send}
          onStop={() => void stop()}
          hint={
            foreign
              ? z.t('ai.chat.foreignHint', { name: chat.owner_name })
              : status.mode === 'permission'
                ? z.t('ai.chat.permissionHint', {})
                : undefined
          }
        />
      </footer>
    </section>
  );
}

const NEAR = 80;

/** Follows the text while it grows, unless the reader has scrolled up. */
function useStickToEnd(...changes: unknown[]) {
  const scroller = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const [away, setAway] = useState(false);

  const toEnd = useCallback(() => {
    follow.current = true;
    setAway(false);
    requestAnimationFrame(() => scroller.current?.scrollTo({ top: scroller.current.scrollHeight }));
  }, []);
  const onScroll = useCallback(() => {
    const element = scroller.current;
    if (!element) return;
    const near = element.scrollHeight - element.scrollTop - element.clientHeight < NEAR;
    follow.current = near;
    setAway(!near);
  }, []);
  useLayoutEffect(() => {
    const element = scroller.current;
    if (element && follow.current) element.scrollTop = element.scrollHeight;
  }, changes);

  return { scroller, onScroll, away, toEnd };
}
