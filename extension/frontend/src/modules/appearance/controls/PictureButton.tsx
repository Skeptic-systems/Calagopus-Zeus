import { faUpload } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { type ReactNode, useRef } from 'react';
import { useToast } from '@/providers/ToastProvider.tsx';
import { dotsFromFile, encodeDots } from '../../../scenes/picture.ts';
import translations from '../../../translations.ts';

interface PictureButtonProps {
  size: { w: number; h: number };
  onPicture: (picture: string) => void;
  className?: string;
  disabled?: boolean;
  children?: ReactNode;
}

/** Turns a picture into dots right in the browser. The file itself is never sent anywhere. */
export default function PictureButton({ size, onPicture, className, disabled, children }: PictureButtonProps) {
  const z = translations.useTranslations();
  const { addToast } = useToast();
  const input = useRef<HTMLInputElement>(null);

  const read = async (file: File | undefined) => {
    if (!file) return;
    try {
      onPicture(encodeDots(await dotsFromFile(file, size)));
    } catch {
      addToast(z.t('look.pictureFailed', {}), 'error');
    }
  };

  return (
    <>
      <button type='button' className={className} disabled={disabled} onClick={() => input.current?.click()}>
        {children ?? (
          <>
            <FontAwesomeIcon icon={faUpload} />
            {z.t('look.upload', {})}
          </>
        )}
      </button>
      <input
        ref={input}
        type='file'
        accept='image/*'
        hidden
        onChange={(event) => {
          void read(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
    </>
  );
}
