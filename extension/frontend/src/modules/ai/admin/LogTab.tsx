import { useQuery } from '@tanstack/react-query';
import Spinner from '@/elements/feedback/Spinner.tsx';
import translations from '../../../translations.ts';
import { getAudit, problem, queries } from '../api.ts';

export default function LogTab({ available }: { available: boolean }) {
  const z = translations.useTranslations();
  const { data, error } = useQuery({
    queryKey: queries.audit,
    queryFn: getAudit,
    enabled: available,
    refetchInterval: 10_000,
  });

  if (!available) return <p className='zx-hint'>{z.t('ai.admin.needsService', {})}</p>;
  if (error) return <p className='zx-hint'>{problem(error)}</p>;
  if (!data) return <Spinner.Centered />;
  return (
    <section className='zx-card'>
      <ol className='za-log'>
        {data.toReversed().map((line, at) => (
          <li key={data.length - at}>
            <time>{line.slice(0, 19)}</time>
            <span>{line.slice(20)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
