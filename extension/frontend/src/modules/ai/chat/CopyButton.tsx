import { faCheck, faCopy } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useState } from 'react';
import { copyToClipboard } from '@/lib/clipboard/copy.ts';
import translations from '../../../translations.ts';

export default function CopyButton({ text }: { text: string }) {
  const z = translations.useTranslations();
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(false), 1500);
    return () => clearTimeout(timer);
  }, [done]);

  const label = z.t(done ? 'ai.chat.copied' : 'ai.chat.copy', {});
  return (
    <button
      type='button'
      className='za-icon'
      aria-label={label}
      title={label}
      onClick={() => {
        void Promise.resolve(copyToClipboard(text.replace(/\n$/, ''))).then(() => setDone(true));
      }}
    >
      <FontAwesomeIcon icon={done ? faCheck : faCopy} />
    </button>
  );
}
