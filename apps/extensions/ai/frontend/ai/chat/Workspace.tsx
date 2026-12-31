import { useQuery } from '@tanstack/react-query';
import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { httpErrorToHuman } from '@/api/axios.ts';
import Spinner from '@/elements/feedback/Spinner.tsx';
import translations from '../../translations.ts';
import { type ChatServer, getChats, queries } from '../api.ts';
import { useAiStatus } from '../status.tsx';
import ChatList from './ChatList.tsx';
import Conversation from './Conversation.tsx';
import '../../../../../../core/frontend/ui/ui.css';
import '../ai.css';

/** `?chat=` is the open chat, `?chat=new` an empty one. Without it phones show the list. */
export default function Workspace({ server }: { server?: ChatServer }) {
  const z = translations.useTranslations();
  const frame = useRestOfScreen<HTMLDivElement>();
  const status = useAiStatus();
  const usable = !!status.data?.access && !!status.data.running;
  const { data: chats } = useQuery({
    queryKey: queries.chats,
    queryFn: getChats,
    enabled: usable,
    refetchInterval: 5000,
  });
  const [params, setParams] = useSearchParams();

  const shown = useMemo(
    () => (server ? chats?.filter((chat) => chat.server?.uuid === server.uuid) : chats),
    [chats, server],
  );
  const picked = params.get('chat');
  const open = useCallback(
    (chat: string | null) =>
      setParams(
        (before) => {
          if (chat) before.set('chat', chat);
          else before.delete('chat');
          return before;
        },
        { replace: true },
      ),
    [setParams],
  );

  const content = () => {
    if (!status.data) {
      return status.error ? <p className='za-blank'>{httpErrorToHuman(status.error)}</p> : <Spinner.Centered />;
    }
    if (!status.data.access) {
      return (
        <div className='za-blank'>
          <h2>{z.t('ai.noAccess', {})}</h2>
          <p>{z.t('ai.noAccessText', {})}</p>
        </div>
      );
    }
    const chat = picked && picked !== 'new' ? picked : null;
    return (
      <>
        <ChatList
          chats={shown}
          current={chat}
          admin={!!status.data.admin}
          server={server}
          waiting={status.data.approvals ?? 0}
          onOpen={open}
        />
        <Conversation key={chat ?? 'new'} id={chat} status={status.data} server={server ?? null} onOpen={open} />
      </>
    );
  };

  return (
    <div ref={frame} className='zx za' data-open={picked ? '' : undefined}>
      {content()}
    </div>
  );
}

const SMALLEST = 420;

/** The chat scrolls inside, so the page takes the height that is left below what the panel shows. */
function useRestOfScreen<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const fit = () => {
      const top = element.getBoundingClientRect().top + window.scrollY;
      const height = window.innerHeight - top;
      // What comes below, such as the space for a bar at the bottom, shows as overflow.
      element.style.height = `${Math.max(SMALLEST, height)}px`;
      const below = document.documentElement.scrollHeight - Math.max(window.innerHeight, top + SMALLEST);
      element.style.height = `${Math.max(SMALLEST, height - Math.max(0, below))}px`;
    };
    fit();
    // Things above it appear late, such as announcements and the bar of a theme.
    const observer = new ResizeObserver(fit);
    observer.observe(document.body);
    if (element.parentElement?.previousElementSibling) observer.observe(element.parentElement.previousElementSibling);
    window.addEventListener('resize', fit);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, []);
  return ref;
}
