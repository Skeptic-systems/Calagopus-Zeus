import { faBars, faGrip, faTableCells } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import { patchLook, useIsLocked, useLook } from '../../core/look.ts';
import translations from '../../translations.ts';

const VIEWS = [
  ['scene', faGrip],
  ['compact', faTableCells],
  ['list', faBars],
] as const;

/** A shortcut to the card layout, right where the cards are. */
export default function ViewToggle() {
  const z = translations.useTranslations();
  const { cards } = useLook();
  if (useIsLocked('cards')) return null;

  return (
    <div className='zeus-view' role='group' aria-label={z.t('card.layout', {})}>
      {VIEWS.map(([view, icon]) => (
        <Tooltip key={view} label={z.t(`card.${view}`, {})}>
          <button
            type='button'
            aria-label={z.t(`card.${view}`, {})}
            aria-pressed={cards === view}
            onClick={() => patchLook({ cards: view })}
          >
            <FontAwesomeIcon icon={icon} />
          </button>
        </Tooltip>
      ))}
    </div>
  );
}
