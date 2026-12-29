import { faArrowUp, faPaperclip, faStop, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useToast } from '@/providers/ToastProvider.tsx';
import type { ChatServer } from '../api.ts';
import translations from '../../../translations.ts';
import { MAX_IMAGES, readImage } from './images.ts';
import ServerPicker from './ServerPicker.tsx';

export interface Draft {
  text: string;
  images: string[];
}

interface ComposerProps {
  /** What was typed is kept for each chat until the page is loaded again. */
  draftKey: string;
  disabled: boolean;
  running: boolean;
  stoppable: boolean;
  images: boolean;
  server: ChatServer | null;
  onServer: (server: ChatServer | null) => void;
  onSend: (draft: Draft) => Promise<boolean>;
  onStop: () => void;
  hint?: string;
}

const EMPTY: Draft = { text: '', images: [] };
const drafts = new Map<string, Draft>();

export default function Composer(props: ComposerProps) {
  const { draftKey, disabled, running, stoppable, images: imagesOn, server, onServer, onSend, onStop, hint } = props;
  const z = translations.useTranslations();
  const { addToast } = useToast();
  const [draft, setDraft] = useState<Draft>(() => drafts.get(draftKey) ?? EMPTY);
  const [sending, setSending] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => void drafts.set(draftKey, draft), [draftKey, draft]);
  useEffect(() => {
    if (matchMedia('(hover: hover)').matches) field.current?.focus({ preventScroll: true });
  }, []);
  useLayoutEffect(() => {
    const element = field.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  }, [draft.text]);

  const empty = !draft.text.trim() && draft.images.length === 0;

  const send = async () => {
    if (empty || disabled || running || sending) return;
    setSending(true);
    const sent = await onSend({ ...draft, text: draft.text.trim() });
    if (sent) {
      drafts.delete(draftKey);
      setDraft(EMPTY);
    }
    setSending(false);
  };

  const attach = async (files: Iterable<File>) => {
    const read = await Promise.all([...files].slice(0, MAX_IMAGES).map(readImage));
    const usable = read.filter((image) => image !== null);
    if (usable.length < read.length) addToast(z.t('ai.errors.image', {}), 'error');
    setDraft((before) => ({ ...before, images: [...before.images, ...usable].slice(0, MAX_IMAGES) }));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    // On phones there is no other way to start a new line.
    const phone = matchMedia('(hover: none)').matches;
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || phone) return;
    event.preventDefault();
    void send();
  };
  const onPaste = (event: ClipboardEvent) => {
    if (!imagesOn || event.clipboardData.files.length === 0) return;
    event.preventDefault();
    void attach(event.clipboardData.files);
  };
  const onDrop = (event: DragEvent) => {
    if (!imagesOn || event.dataTransfer.files.length === 0) return;
    event.preventDefault();
    void attach(event.dataTransfer.files);
  };

  return (
    <form
      className='za-composer'
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
      onDragOver={(event) => imagesOn && event.preventDefault()}
      onDrop={onDrop}
    >
      {draft.images.length > 0 && (
        <ul className='za-attached'>
          {draft.images.map((image, at) => (
            <li key={image.slice(-60)}>
              <img src={image} alt='' />
              <button
                type='button'
                aria-label={z.t('ai.chat.removeImage', {})}
                onClick={() => setDraft({ ...draft, images: draft.images.filter((_, other) => other !== at) })}
              >
                <FontAwesomeIcon icon={faXmark} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <textarea
        ref={field}
        rows={1}
        value={draft.text}
        maxLength={20_000}
        placeholder={z.t('ai.chat.placeholder', {})}
        aria-label={z.t('ai.chat.placeholder', {})}
        onChange={(event) => setDraft({ ...draft, text: event.target.value })}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
      />
      <div className='za-tools'>
        <ServerPicker value={server} onChange={onServer} />
        {imagesOn && (
          <>
            <input
              ref={picker}
              hidden
              multiple
              type='file'
              accept='image/png,image/jpeg,image/webp,image/gif'
              onChange={(event) => {
                if (event.target.files) void attach(event.target.files);
                event.target.value = '';
              }}
            />
            <button
              type='button'
              className='za-icon'
              aria-label={z.t('ai.chat.attach', {})}
              title={z.t('ai.chat.attach', {})}
              onClick={() => picker.current?.click()}
            >
              <FontAwesomeIcon icon={faPaperclip} />
            </button>
          </>
        )}
        {hint && <span className='za-tip'>{hint}</span>}
        {running ? (
          <button
            type='button'
            className='za-send'
            disabled={!stoppable}
            aria-label={z.t('ai.chat.stop', {})}
            title={z.t('ai.chat.stop', {})}
            onClick={onStop}
          >
            <FontAwesomeIcon icon={faStop} />
          </button>
        ) : (
          <button
            type='submit'
            className='za-send'
            disabled={empty || disabled || sending}
            aria-label={z.t('ai.chat.send', {})}
            title={z.t('ai.chat.send', {})}
          >
            <FontAwesomeIcon icon={faArrowUp} />
          </button>
        )}
      </div>
    </form>
  );
}
