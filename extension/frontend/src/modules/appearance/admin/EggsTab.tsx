import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import getEggCounts from '@/api/admin/eggs/getEggCounts.ts';
import searchEggs from '@/api/admin/eggs/searchEggs.ts';
import Spinner from '@/elements/feedback/Spinner.tsx';
import type { TabProps } from './AdminPage.tsx';
import { resolveEgg } from '../../../core/eggs.ts';
import { SceneCanvas, useLibrary } from '../../../scenes/ui/index.tsx';
import translations from '../../../translations.ts';
import EggDetail from './EggDetail.tsx';

const PER_PAGE = 25;

export default function EggsTab({ settings, change, readOnly }: TabProps) {
  const z = translations.useTranslations();
  const library = useLibrary();
  const [search, setSearch] = useState('');
  const query = useDeferredValue(search.trim());
  const [picked, setPicked] = useState<string | null>(null);

  const { data, isPending, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['zeus', 'eggs', query],
    queryFn: ({ pageParam }) => searchEggs(null, pageParam, query || undefined, PER_PAGE),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.perPage < last.total ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });
  const { data: counts } = useQuery({ queryKey: ['zeus', 'egg-counts'], queryFn: getEggCounts });

  const eggs = data?.pages.flatMap((page) => page.data) ?? [];
  const servers = (uuid: string) => z.tItem('server', counts?.[uuid]?.nestEggServers ?? 0);
  const current = eggs.find(({ egg }) => egg.uuid === picked) ?? eggs[0];

  if (!library || isPending) return <Spinner.Centered />;

  return (
    <div className='zx-columns zx-columns-eggs'>
      <section className='zx-card'>
        <header className='zx-card-head'>
          <h2>{z.t('eggs.title', {})}</h2>
          <label className='zx-search'>
            <FontAwesomeIcon icon={faMagnifyingGlass} />
            <input
              type='search'
              value={search}
              placeholder={z.t('eggs.search', { count: data?.pages[0]?.total ?? 0 })}
              aria-label={z.t('eggs.title', {})}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        </header>
        <ul className='zx-eggs'>
          {eggs.map(({ egg, nest }) => {
            const { scene, tone } = resolveEgg(library, egg.name, settings.eggs[egg.uuid]);
            const picture = settings.pictures[egg.uuid];
            const own = !!picture || !!settings.eggs[egg.uuid];
            return (
              <li key={egg.uuid}>
                <button
                  type='button'
                  aria-pressed={egg.uuid === current?.egg.uuid}
                  onClick={() => {
                    setPicked(egg.uuid);
                    // On narrow screens the details are below the list.
                    requestAnimationFrame(() =>
                      document.getElementById('zeus-egg')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
                    );
                  }}
                >
                  <span className='zx-thumb'>
                    <SceneCanvas scene={scene} tone={tone} picture={picture} on pixel={0.8} />
                  </span>
                  <span className='zx-egg-name'>
                    <b>{egg.name}</b>
                    <span>{nest.name}</span>
                  </span>
                  <span className='zx-egg-scene'>
                    <i className='zx-diamond' data-own={own || undefined} style={{ color: tone }} aria-hidden='true' />
                    {picture ? z.t('eggs.picture', {}) : scene.label}
                  </span>
                  <span className='zx-egg-servers'>{servers(egg.uuid)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {eggs.length === 0 && <p className='zx-hint'>{z.t('eggs.none', {})}</p>}
        {hasNextPage && (
          <button type='button' className='zx-more' disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
            {z.t('eggs.more', {})}
          </button>
        )}
      </section>

      {current && (
        <EggDetail
          key={current.egg.uuid}
          egg={current.egg}
          nest={current.nest}
          servers={servers(current.egg.uuid)}
          library={library}
          settings={settings}
          change={change}
          readOnly={readOnly}
        />
      )}
    </div>
  );
}
