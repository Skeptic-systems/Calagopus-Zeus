import { useState } from 'react';
import getEggs from '@/api/admin/nests/eggs/getEggs.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import type { Library } from '../../../scenes/ui/library.ts';
import type { AppearanceSettings } from './api.ts';
import { resolveEgg } from '../../../core/eggs.ts';
import { CARD_DOTS } from '../../../scenes/picture.ts';
import { SceneCanvas } from '../../../scenes/ui/index.tsx';
import translations from '../../../translations.ts';
import ColorField from '../controls/ColorField.tsx';
import PictureButton from '../controls/PictureButton.tsx';
import Swatches from '../controls/Swatches.tsx';

const TONES = [
  ['Moss', '#5FD36B'],
  ['Teal', '#2BD4B0'],
  ['Amber', '#F7B733'],
  ['Violet', '#A98BFF'],
  ['Orange', '#FF8A3D'],
  ['Glacier', '#4CC9FF'],
  ['Blue', '#6B93FF'],
  ['Ember', '#FF4D61'],
] as const;

const SCENES_PER_STEP = 12;

interface EggDetailProps {
  egg: { uuid: string; name: string };
  nest: { uuid: string; name: string };
  servers: string;
  library: Library;
  settings: AppearanceSettings;
  change: (patch: Partial<AppearanceSettings>) => void;
  readOnly: boolean;
}

export default function EggDetail({ egg, nest, servers, library, settings, change, readOnly }: EggDetailProps) {
  const z = translations.useTranslations();
  const { addToast } = useToast();
  const [search, setSearch] = useState('');
  const [shown, setShown] = useState(SCENES_PER_STEP);
  const [applying, setApplying] = useState(false);

  const card = settings.eggs[egg.uuid];
  const picture = settings.pictures[egg.uuid];
  const { scene, tone } = resolveEgg(library, egg.name, card);

  // The scene in use when the egg was opened comes first, and stays there while others are tried.
  const [first] = useState(scene);
  const wanted = search.trim().toLowerCase();
  const scenes = [first, ...library.SCENES.filter((entry) => entry !== first)].filter(
    (entry) =>
      entry.label.toLowerCase().includes(wanted) || entry.eggs.some((name) => name.toLowerCase().includes(wanted)),
  );

  const withoutPicture = () => {
    const { [egg.uuid]: _, ...pictures } = settings.pictures;
    return pictures;
  };
  const setCard = (patch: { scene?: string | null; tone?: string | null }) => ({
    eggs: { ...settings.eggs, [egg.uuid]: { ...card, ...patch } },
  });

  const clear = () => {
    const { [egg.uuid]: _, ...eggs } = settings.eggs;
    change({ eggs, pictures: withoutPicture() });
  };

  const applyToNest = async () => {
    setApplying(true);
    try {
      const eggs = { ...settings.eggs };
      let count = 0;
      for (let page = 1; ; page++) {
        const result = await getEggs(nest.uuid, page, undefined, 100);
        for (const { uuid } of result.data) {
          if (uuid !== egg.uuid && (eggs[uuid] || settings.pictures[uuid])) continue;
          eggs[uuid] = { scene: scene.id, tone: card?.tone ?? null };
          count++;
        }
        if (result.data.length === 0 || page * result.perPage >= result.total) break;
      }
      change({ eggs });
      addToast(z.t('eggs.nestDone', { count }), 'success');
    } catch (err) {
      addToast(httpErrorToHuman(err), 'error');
    } finally {
      setApplying(false);
    }
  };

  return (
    <section className='zx-card zx-egg' id='zeus-egg'>
      <header className='zx-card-head'>
        <h2>{egg.name}</h2>
        <span className='zx-egg-servers'>{servers}</span>
      </header>

      <div className='zx-states'>
        {[true, false].map((on) => (
          <div key={String(on)}>
            <SceneCanvas scene={scene} tone={tone} picture={picture} on={on} moving />
            <span data-on={on || undefined}>{z.t(on ? 'eggs.online' : 'eggs.offline', {})}</span>
          </div>
        ))}
      </div>

      <div className='zx-egg-part'>
        <header>
          <h3>{z.t('eggs.scene', {})}</h3>
          {picture ? (
            <button
              type='button'
              className='zx-link'
              disabled={readOnly}
              onClick={() => change({ pictures: withoutPicture() })}
            >
              {z.t('eggs.removePicture', {})}
            </button>
          ) : (
            <PictureButton
              size={CARD_DOTS}
              className='zx-link'
              disabled={readOnly}
              onPicture={(next) => change({ pictures: { ...settings.pictures, [egg.uuid]: next } })}
            />
          )}
        </header>
        <input
          type='search'
          className='zx-input'
          value={search}
          placeholder={z.t('eggs.sceneSearch', {})}
          aria-label={z.t('eggs.sceneSearch', {})}
          onChange={(event) => {
            setSearch(event.target.value);
            setShown(SCENES_PER_STEP);
          }}
        />
        <div className='zx-scenes'>
          {scenes.slice(0, shown).map((entry) => (
            <button
              key={entry.id}
              type='button'
              aria-pressed={!picture && entry === scene}
              disabled={readOnly}
              onClick={() => change({ ...setCard({ scene: entry.id }), pictures: withoutPicture() })}
            >
              <span>
                <SceneCanvas scene={entry} on pixel={1} />
              </span>
              {entry.label}
            </button>
          ))}
        </div>
        {scenes.length > shown && (
          <button type='button' className='zx-more' onClick={() => setShown(shown + SCENES_PER_STEP * 2)}>
            {z.t('eggs.more', {})}
          </button>
        )}
      </div>

      <div className='zx-egg-part'>
        <header>
          <h3>{z.t('eggs.color', {})}</h3>
          {card?.tone && (
            <button
              type='button'
              className='zx-link'
              disabled={readOnly}
              onClick={() => change(setCard({ tone: null }))}
            >
              {z.t('eggs.colorScene', {})}
            </button>
          )}
        </header>
        <Swatches
          colors={TONES}
          value={tone}
          disabled={readOnly}
          onChange={(next) => change(setCard({ tone: next }))}
        />
        <ColorField value={tone} disabled={readOnly} onChange={(next) => change(setCard({ tone: next }))} />
      </div>

      {!picture && (
        <div className='zx-switch zx-egg-part'>
          <span>
            <h3>{z.t('eggs.nest', { nest: nest.name })}</h3>
            <p>{z.t('eggs.nestText', {})}</p>
          </span>
          <button
            type='button'
            className='zx-button'
            disabled={readOnly || applying}
            onClick={() => void applyToNest()}
          >
            {z.t('eggs.nestButton', {})}
          </button>
        </div>
      )}

      {(card || picture) && (
        <div className='zx-egg-part'>
          <button type='button' className='zx-link' disabled={readOnly} onClick={clear}>
            {z.t('eggs.resetEgg', {})}
          </button>
        </div>
      )}
    </section>
  );
}
