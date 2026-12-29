import { faUpload } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { HERO_DOTS } from '../../../scenes/picture.ts';
import { HeroCanvas } from '../../../scenes/ui/index.tsx';
import translations from '../../../translations.ts';
import PictureButton from './PictureButton.tsx';

const HEROES = ['temple', 'ribbon', 'horizon'] as const;

interface HeroPickerProps {
  value: string;
  tone: string;
  picture: string;
  onChange: (hero: string, picture?: string) => void;
  disabled?: boolean;
}

export default function HeroPicker({ value, tone, picture, onChange, disabled }: HeroPickerProps) {
  const z = translations.useTranslations();

  return (
    <div className='zx-heroes'>
      {HEROES.map((id) => (
        <button key={id} type='button' aria-pressed={value === id} disabled={disabled} onClick={() => onChange(id)}>
          <span>
            <HeroCanvas id={id} tone={tone} focus={0.5} pixel={0.5} />
          </span>
          {z.t(`look.${id}`, {})}
        </button>
      ))}
      <div className='zx-hero-upload' data-active={value === 'picture' || undefined}>
        {picture && (
          <button
            type='button'
            aria-pressed={value === 'picture'}
            aria-label={z.t('eggs.picture', {})}
            disabled={disabled}
            onClick={() => onChange('picture')}
          >
            <span>
              <HeroCanvas id='picture' tone={tone} picture={picture} pixel={0.5} />
            </span>
          </button>
        )}
        <PictureButton
          size={HERO_DOTS}
          disabled={disabled}
          className={picture ? 'zx-link' : undefined}
          onPicture={(next) => onChange('picture', next)}
        >
          {picture ? (
            z.t('look.replace', {})
          ) : (
            <>
              <span>
                <FontAwesomeIcon icon={faUpload} />
              </span>
              {z.t('look.upload', {})}
            </>
          )}
        </PictureButton>
      </div>
    </div>
  );
}
