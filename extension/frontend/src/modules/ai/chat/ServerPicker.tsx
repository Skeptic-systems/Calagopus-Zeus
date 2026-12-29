import { faServer, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useDebouncedValue } from '@mantine/hooks';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import Popover from '@/elements/overlays/Popover.tsx';
import translations from '../../../translations.ts';
import { type ChatServer, getServers, problem, queries } from '../api.ts';

interface ServerPickerProps {
  value: ChatServer | null;
  onChange: (server: ChatServer | null) => void;
}

/** The server a message is about. The AI gets its details together with the message. */
export default function ServerPicker({ value, onChange }: ServerPickerProps) {
  const z = translations.useTranslations();
  const [opened, setOpened] = useState(false);

  return (
    <Popover opened={opened} onChange={setOpened} position='top-start' shadow='md' trapFocus>
      <span className='za-server' data-chosen={value ? '' : undefined}>
        <Popover.Target>
          <button type='button' onClick={() => setOpened(!opened)}>
            <FontAwesomeIcon icon={faServer} />
            <span>{value ? value.name : z.t('ai.chat.pickServer', {})}</span>
          </button>
        </Popover.Target>
        {value && (
          <button type='button' aria-label={z.t('ai.chat.noServer', {})} onClick={() => onChange(null)}>
            <FontAwesomeIcon icon={faXmark} />
          </button>
        )}
      </span>
      <Popover.Dropdown p={0}>
        <ServerSearch
          current={value?.uuid}
          onPick={(server) => {
            onChange(server);
            setOpened(false);
          }}
        />
      </Popover.Dropdown>
    </Popover>
  );
}

interface ServerSearchProps {
  current?: string;
  onPick: (server: ChatServer) => void;
}

export function ServerSearch({ current, onPick }: ServerSearchProps) {
  const z = translations.useTranslations();
  const [search, setSearch] = useState('');
  const [query] = useDebouncedValue(search.trim(), 200);
  const { data, error } = useQuery({
    queryKey: queries.servers(query),
    queryFn: () => getServers(query),
    placeholderData: keepPreviousData,
  });

  return (
    <div className='zx za-picker'>
      <input
        type='search'
        className='zx-input'
        value={search}
        placeholder={z.t('ai.chat.searchServer', {})}
        aria-label={z.t('ai.chat.searchServer', {})}
        onChange={(event) => setSearch(event.target.value)}
      />
      <ul>
        {data?.servers.map((server) => (
          <li key={server.uuid}>
            <button type='button' aria-pressed={server.uuid === current} onClick={() => onPick(server)}>
              <b>{server.name}</b>
              <span>{[server.egg, server.address].filter(Boolean).join(' · ')}</span>
            </button>
          </li>
        ))}
        {data?.servers.length === 0 && <li className='za-none'>{z.t('ai.chat.noServerFound', {})}</li>}
        {data && data.total > data.servers.length && (
          <li className='za-none'>{z.t('ai.chat.moreServers', { count: data.total - data.servers.length })}</li>
        )}
        {error && <li className='za-none'>{problem(error)}</li>}
      </ul>
    </div>
  );
}
