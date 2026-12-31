'use client';

import { MagnifyingGlassIcon } from '@phosphor-icons/react';
import { type CSSProperties, memo, useDeferredValue, useMemo, useState } from 'react';
import type { Scene } from '@scenes/types.ts';
import { useLibrary } from '@/lib/library.ts';
import { Island } from './Dots.tsx';

const FIRST = 24;
/** A mix of well-known games for the start, instead of 54 kinds of Minecraft. */
const FAVOURITES = [
  'minecraft', 'valheim', 'rust', 'ark-ascended', 'palworld', 'terraria', 'satisfactory', 'counter-strike-2',
  'enshrouded', 'factorio', '7-days', 'project-zomboid', 'garrys-mod', 'dayz', 'fivem', 'v-rising',
  'space-engineers', 'euro-truck', 'among-us', 'conan', 'team-fortress-2', 'the-forest', 'barotrauma', 'teamspeak-3',
];

const Cell = memo(function Cell({ scene }: { scene: Scene }) {
  const [moving, setMoving] = useState(false);
  return (
    <li style={{ '--tone': scene.tone } as CSSProperties} onPointerEnter={() => setMoving(true)} onPointerLeave={() => setMoving(false)}>
      <div>
        <Island scene={scene} on moving={moving} pixel={1} />
      </div>
      <span>{scene.label}</span>
    </li>
  );
});

export default function Atlas() {
  const library = useLibrary();
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState('');
  const [all, setAll] = useState(false);
  const query = useDeferredValue(search.trim().toLowerCase());

  const found = useMemo(() => {
    if (!library) return [];
    const { GROUPS, SCENES, sceneById, FALLBACK_SCENE } = library;
    if (!group && !query) {
      const first = FAVOURITES.flatMap((id) => sceneById(id) ?? []);
      return [...first, ...SCENES.filter((scene) => scene !== FALLBACK_SCENE && !first.includes(scene))];
    }
    const scenes = GROUPS.filter(({ id }) => !group || id === group).flatMap((each) => each.scenes);
    return scenes.filter(({ label, eggs }) => !query || [label, ...eggs].some((name) => name.toLowerCase().includes(query)));
  }, [library, group, query]);

  const shown = all ? found : found.slice(0, FIRST);
  const total = library ? library.SCENES.length - 1 : 332;

  return (
    <div className='wrap'>
      <div className='head'>
        <h2>{total} islands, and yours is probably there</h2>
        <p>Zeus recognises a server by its egg and picks the island. No setup needed.</p>
      </div>
      <div className='atlas-tools'>
        <label>
          <MagnifyingGlassIcon aria-hidden='true' />
          <input
            type='search'
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setAll(false);
            }}
            placeholder='Which game do you host?'
            aria-label='Search islands'
          />
        </label>
        <div className='atlas-groups' role='group' aria-label='Kind'>
          {[{ id: '', label: 'All' }, ...(library?.GROUPS ?? [])].map(({ id, label }) => (
            <button
              key={id}
              type='button'
              aria-pressed={group === id}
              onClick={() => {
                setGroup(id);
                setAll(false);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <ul className='atlas'>
        {shown.map((scene) => (
          <Cell key={scene.id} scene={scene} />
        ))}
      </ul>
      {library && found.length === 0 && (
        <p className='atlas-none'>
          No island for “{search}” yet. The server still works and gets a plain one.{' '}
          <a href='https://github.com/Skeptic-systems/Calagopus-Zeus/issues'>Ask for it on GitHub</a>
        </p>
      )}
      {shown.length < found.length && (
        <button type='button' className='cta atlas-more' onClick={() => setAll(true)}>
          Show all {found.length}
        </button>
      )}
    </div>
  );
}
