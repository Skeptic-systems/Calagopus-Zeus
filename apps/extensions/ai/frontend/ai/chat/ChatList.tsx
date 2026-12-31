import { faEllipsis, faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink } from 'react-router';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import Menu from '@/elements/overlays/Menu.tsx';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import Choice from '../../../../../../core/frontend/ui/Choice.tsx';
import translations from '../../translations.ts';
import { type ChatServer, type ChatSummary, deleteChat, problem, queries, renameChat } from '../api.ts';
import { AI_PATH } from '../status.tsx';

type Owner = 'all' | 'mine' | 'others';

interface ChatListProps {
  chats: ChatSummary[] | undefined;
  current: string | null;
  admin: boolean;
  server?: ChatServer;
  waiting: number;
  onOpen: (chat: string | null) => void;
}

export default function ChatList({ chats, current, admin, server, waiting, onOpen }: ChatListProps) {
  const z = translations.useTranslations();
  const { user } = useAuth();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const [owner, setOwner] = useState<Owner>('all');
  const [search, setSearch] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ChatSummary | null>(null);

  const found = useMemo(() => {
    const words = search.trim().toLowerCase();
    return chats?.filter((chat) => {
      const mine = chat.owner_id === user?.uuid;
      if (admin && owner !== 'all' && (owner === 'mine') !== mine) return false;
      return `${chat.title} ${chat.owner_name} ${chat.server?.name ?? ''}`.toLowerCase().includes(words);
    });
  }, [chats, search, owner, admin, user]);
  const nextWaiting = chats?.find((chat) => chat.waiting);

  const rename = async (chat: ChatSummary, title: string) => {
    setRenaming(null);
    if (!title.trim() || title.trim() === chat.title) return;
    try {
      await renameChat(chat.id, title.trim());
      await queryClient.invalidateQueries({ queryKey: queries.chats });
      await queryClient.invalidateQueries({ queryKey: queries.chat(chat.id) });
    } catch (err) {
      addToast(problem(err), 'error');
    }
  };

  const remove = async (chat: ChatSummary) => {
    await deleteChat(chat.id);
    setDeleting(null);
    if (chat.id === current) onOpen(null);
    await queryClient.invalidateQueries({ queryKey: queries.chats });
  };

  return (
    <aside className='za-list'>
      <header>
        <h2>{z.t('ai.chat.chats', {})}</h2>
        <button type='button' className='zx-button zx-button-main za-new' onClick={() => onOpen('new')}>
          <FontAwesomeIcon icon={faPlus} />
          {z.t('ai.chat.new', {})}
        </button>
      </header>

      {admin && waiting > 0 && nextWaiting && (
        <button type='button' className='za-waiting' onClick={() => onOpen(nextWaiting.id)}>
          <i className='zx-diamond' aria-hidden='true' />
          {z.t(waiting === 1 ? 'ai.chat.oneWaiting' : 'ai.chat.manyWaiting', { count: waiting })}
        </button>
      )}

      {admin && (
        <Choice
          label={z.t('ai.chat.owner', {})}
          value={owner}
          options={[
            { value: 'all', label: z.t('ai.chat.all', {}) },
            { value: 'mine', label: z.t('ai.chat.mine', {}) },
            { value: 'others', label: z.t('ai.chat.others', {}) },
          ]}
          onChange={(value) => setOwner(value as Owner)}
        />
      )}
      {(chats?.length ?? 0) > 6 && (
        <input
          type='search'
          className='zx-input'
          value={search}
          placeholder={z.t('ai.chat.search', {})}
          aria-label={z.t('ai.chat.search', {})}
          onChange={(event) => setSearch(event.target.value)}
        />
      )}

      <ul>
        {found?.map((chat) => (
          <li key={chat.id} data-current={chat.id === current || undefined}>
            {renaming === chat.id ? (
              <TitleField title={chat.title} onDone={(title) => void rename(chat, title)} />
            ) : (
              <>
                <button
                  type='button'
                  className='za-chat'
                  aria-current={chat.id === current ? 'page' : undefined}
                  onClick={() => onOpen(chat.id)}
                >
                  <b>{chat.title || z.t('ai.chat.untitled', {})}</b>
                  <span>
                    {admin && chat.owner_id !== user?.uuid && <em>{chat.owner_name}</em>}
                    {!server && chat.server && <span>{chat.server.name}</span>}
                    <When at={chat.updated} />
                  </span>
                </button>
                {(chat.waiting || chat.active_run) && (
                  <i
                    className='zx-diamond za-busy'
                    data-waiting={chat.waiting || undefined}
                    title={z.t(chat.waiting ? 'ai.approval.waiting' : 'ai.chat.working', {})}
                  />
                )}
                <Menu position='bottom-end' shadow='md'>
                  <Menu.Target>
                    <button type='button' className='za-icon' aria-label={z.t('ai.chat.options', {})}>
                      <FontAwesomeIcon icon={faEllipsis} />
                    </button>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item onClick={() => setRenaming(chat.id)}>{z.t('ai.chat.rename', {})}</Menu.Item>
                    <Menu.Item color='red' onClick={() => setDeleting(chat)}>
                      {z.t('ai.chat.delete', {})}
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              </>
            )}
          </li>
        ))}
        {found?.length === 0 && (
          <li className='za-none'>{z.t(chats?.length ? 'ai.chat.noneFound' : 'ai.chat.none', {})}</li>
        )}
      </ul>

      {server && (
        <NavLink to={AI_PATH} className='zx-link'>
          {z.t('ai.chat.allChats', {})}
        </NavLink>
      )}

      <ConfirmationModal
        opened={!!deleting}
        onClose={() => setDeleting(null)}
        title={z.t('ai.chat.delete', {})}
        confirm={z.t('ai.chat.delete', {})}
        onConfirmed={() => (deleting ? remove(deleting) : undefined)}
      >
        {z.t('ai.chat.deleteText', { title: deleting?.title || z.t('ai.chat.untitled', {}) })}
      </ConfirmationModal>
    </aside>
  );
}

/** Takes over what was typed when it is left. Escape leaves the title as it was. */
function TitleField({ title, onDone }: { title: string; onDone: (title: string) => void }) {
  const z = translations.useTranslations();
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // The menu this was opened from holds the focus until it is gone.
    const timer = setTimeout(() => {
      field.current?.focus();
      field.current?.select();
    }, 80);
    return () => clearTimeout(timer);
  }, []);

  return (
    <input
      ref={field}
      type='text'
      className='zx-input'
      defaultValue={title}
      maxLength={80}
      aria-label={z.t('ai.chat.rename', {})}
      onBlur={(event) => onDone(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.currentTarget.value = title;
        if (event.key === 'Enter' || event.key === 'Escape') event.currentTarget.blur();
      }}
    />
  );
}

/** The time today, else the day. */
function When({ at }: { at: number }) {
  const { language } = useTranslations();
  const date = new Date(at * 1000);
  const today = date.toDateString() === new Date().toDateString();
  return (
    <time dateTime={date.toISOString()} title={date.toLocaleString(language)}>
      {today
        ? date.toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' })
        : date.toLocaleDateString(language, { day: 'numeric', month: 'short' })}
    </time>
  );
}
