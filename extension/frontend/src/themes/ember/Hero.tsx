import { faPaintbrush, faServer } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useIsLocked, useLook, usePanelAppearance, usePersonalPicture } from '../../core/look.ts';
import { usePanelPicture } from '../../core/pictures.ts';
import { type Totals, useServerTotals, useTotalsHistory } from '../../core/useServerTotals.ts';
import { ChartCanvas, HeroCanvas } from '../../scenes/ui/index.tsx';
import translations from '../../translations.ts';
import { sizePair } from './format.ts';
import ViewToggle from './ViewToggle.tsx';

function greetingKey() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) return 'hero.morning';
  return hour >= 18 || hour < 5 ? 'hero.evening' : 'hero.day';
}

function Total({
  label,
  value,
  limit,
  course,
  max,
}: Record<'label' | 'value' | 'limit', string> & {
  course: number[];
  max: number;
}) {
  const values = useMemo(() => {
    const top = Math.max(max, ...course, 0.001);
    return course.length > 0 ? course.map((v) => 0.08 + (v / top) * 0.84) : [0.08];
  }, [course, max]);

  return (
    <div className='zeus-total'>
      <p>
        <span>{label}</span>
        <span>
          <b>{value}</b> {limit}
        </span>
      </p>
      <div className='zeus-total-chart'>
        <ChartCanvas values={values} tone='#C9C9D2' />
      </div>
    </div>
  );
}

function TotalsRow({ totals }: { totals: Totals }) {
  const z = translations.useTranslations();
  const history = useTotalsHistory(totals);
  const courses = useMemo(
    () => ({
      online: history.map((sample) => sample.online),
      cpu: history.map((sample) => sample.cpu),
      memory: history.map((sample) => sample.memory),
      disk: history.map((sample) => sample.disk),
    }),
    [history],
  );

  const memory = sizePair(totals.memory, totals.memoryLimit);
  const disk = sizePair(totals.disk, totals.diskLimit);
  const known = (value: string) => (totals.loaded ? value : '–');
  const of = (value: string | null) => (value ? z.t('totals.of', { value }) : '');
  const pair = (size: typeof memory) => (size.limit?.endsWith(size.unit) ? size.value : `${size.value} ${size.unit}`);

  return (
    <div className='zeus-totals'>
      <Total
        label={z.t('totals.online', {})}
        value={known(String(totals.online))}
        limit={of(String(totals.total))}
        course={courses.online}
        max={totals.total}
      />
      <Total
        label={z.t('totals.cpu', {})}
        value={known((totals.cpu / 100).toLocaleString(undefined, { maximumFractionDigits: 2 }))}
        limit={
          totals.cpuLimit > 0 ? of(z.t('totals.cores', { value: Number((totals.cpuLimit / 100).toFixed(1)) })) : ''
        }
        course={courses.cpu}
        max={totals.cpuLimit}
      />
      <Total
        label={z.t('totals.memory', {})}
        value={known(pair(memory))}
        limit={of(memory.limit)}
        course={courses.memory}
        max={totals.memoryLimit}
      />
      <Total
        label={z.t('totals.disk', {})}
        value={known(pair(disk))}
        limit={of(disk.limit)}
        course={courses.disk}
        max={totals.diskLimit}
      />
    </div>
  );
}

export default function Hero() {
  const z = translations.useTranslations();
  const { user } = useAuth();
  const look = useLook();
  const panel = usePanelAppearance();
  const totals = useServerTotals();
  const personal = usePersonalPicture();
  const heroLocked = useIsLocked('hero');
  const shared = usePanelPicture('hero');

  const name = user?.nameFirst || user?.username || '';
  const greeting = panel.greeting ? panel.greeting.replaceAll('{name}', name) : z.t(greetingKey(), { name });

  let status = '';
  if (totals.loaded) {
    const { online, total } = totals;
    if (total === 0) status = z.t('hero.empty', {});
    else if (online === 0) status = z.t('hero.noneOnline', {});
    else if (total === 1) status = z.t('hero.oneOnline', {});
    else if (online === 1) status = z.t('hero.oneOnlineOf', { total });
    else status = online === total ? z.t('hero.allOnline', { total }) : z.t('hero.online', { online, total });
    if (totals.tight) status += ` ${z.t(`hero.${totals.tight.kind}`, { name: totals.tight.server.name })}`;
  }
  const first = totals.tight?.server ?? totals.servers[0];

  return (
    <section className='zeus-hero' data-zeus-part='hero'>
      <div className='zeus-hero-stage'>
        <div className='zeus-hero-picture'>
          <HeroCanvas
            id={look.hero}
            tone={look.accent}
            moving={look.motion}
            quietLeft
            picture={look.hero === 'picture' ? (heroLocked ? shared : personal || shared) : null}
          />
        </div>
        <div className='zeus-hero-text'>
          <h1>{greeting}</h1>
          <p>{status || ' '}</p>
          <div className='zeus-hero-actions'>
            {first && (
              <Link to={`/server/${first.uuidShort}`} className='zeus-button zeus-button-main'>
                <FontAwesomeIcon icon={faServer} />
                <span>{z.t('hero.open', { name: first.name })}</span>
              </Link>
            )}
            {!heroLocked && (
              <Link to='/account/customize?part=hero' className='zeus-button'>
                <FontAwesomeIcon icon={faPaintbrush} />
                {z.t('hero.edit', {})}
              </Link>
            )}
          </div>
        </div>
      </div>
      {totals.total > 0 && <TotalsRow totals={totals} />}
      <ViewToggle />
    </section>
  );
}
