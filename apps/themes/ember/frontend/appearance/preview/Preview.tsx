import { faArrowUpRightFromSquare, faDesktop, faMobileScreen } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useRef, useState } from 'react';
import Choice from '../../../../../../core/frontend/ui/Choice.tsx';
import { useServerTotals } from '../../lib/useServerTotals.ts';
import translations from '../../translations.ts';
import { type FrameMessage, type PreviewMessage, previewUrl } from './frame.ts';

const DEVICES = { desktop: { w: 1440, h: 1040 }, phone: { w: 390, h: 844 } };

export type PreviewPage = 'dashboard' | 'server' | 'sign-in';

interface PreviewProps {
  message: Omit<PreviewMessage, 'type'>;
  pages: readonly PreviewPage[];
  page: PreviewPage;
  onPage: (page: PreviewPage) => void;
  onPart?: (part: string) => void;
  title?: React.ReactNode;
  badge?: React.ReactNode;
}

export default function Preview({ message, pages, page, onPage, onPart, title, badge }: PreviewProps) {
  const z = translations.useTranslations();
  const frame = useRef<HTMLIFrameElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [device, setDevice] = useState<keyof typeof DEVICES>('desktop');
  const [width, setWidth] = useState(0);
  const [ready, setReady] = useState(0);
  const { servers, loaded } = useServerTotals();

  useEffect(() => {
    if (!stage.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const listen = (event: MessageEvent<FrameMessage>) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === 'zeus-ready') setReady((count) => count + 1);
      if (event.data?.type === 'zeus-part') onPart?.(event.data.part);
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [onPart]);

  useEffect(() => {
    if (ready === 0) return;
    frame.current?.contentWindow?.postMessage(
      { type: 'zeus-look', ...message } satisfies PreviewMessage,
      window.location.origin,
    );
  }, [ready, message]);

  const server = servers[0]?.uuidShort;
  const path = { dashboard: '/', server: server ? `/server/${server}` : null, 'sign-in': '/zeus/sign-in' }[page];
  const size = DEVICES[device];
  const scale = Math.min(1, width / size.w);

  return (
    <section className='zx-preview' data-device={device}>
      <header>
        <h2>
          {title ?? z.t('preview.title', {})}
          {badge}
        </h2>
        {pages.length > 1 && (
          <Choice
            label={z.t('preview.title', {})}
            value={page}
            onChange={(value) => onPage(value as PreviewPage)}
            options={pages.map((id) => ({
              value: id,
              label: z.t(id === 'sign-in' ? 'preview.signIn' : `preview.${id}`, {}),
            }))}
          />
        )}
        <Choice
          label={`${z.t('preview.desktop', {})} / ${z.t('preview.phone', {})}`}
          value={device}
          onChange={(value) => setDevice(value as keyof typeof DEVICES)}
          options={[
            { value: 'desktop', label: z.t('preview.desktop', {}), icon: faDesktop },
            { value: 'phone', label: z.t('preview.phone', {}), icon: faMobileScreen },
          ]}
        />
      </header>
      <div ref={stage} className='zx-preview-stage' style={{ height: size.h * scale }}>
        {path && width > 0 ? (
          <iframe
            ref={frame}
            key={path}
            src={previewUrl(path)}
            title={z.t('preview.title', {})}
            tabIndex={-1}
            style={{ width: size.w, height: size.h, transform: `scale(${scale})` }}
          />
        ) : (
          loaded && !path && <p>{z.t('preview.noServer', {})}</p>
        )}
      </div>
      {onPart && (
        <p className='zx-hint'>
          <FontAwesomeIcon icon={faArrowUpRightFromSquare} />
          {z.t('preview.hint', {})}
        </p>
      )}
    </section>
  );
}
