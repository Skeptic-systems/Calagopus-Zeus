import { faWandMagicSparkles } from '@fortawesome/free-solid-svg-icons';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { removeMainLink, setMainLink } from '../../../../../core/frontend/links.ts';
import translations from '../translations.ts';
import { getStatus, queries } from './api.ts';

export const AI_ICON = faWandMagicSparkles;
export const AI_PATH = '/account/ai';

/** Unknown until the panel answered. Routes are built before that and stay open meanwhile. */
let access: boolean | null = null;
export const mayHaveAccess = () => access !== false;

export function useAiStatus() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...queries.status, user?.uuid],
    queryFn: getStatus,
    enabled: !!user && !user.suspended,
    refetchInterval: 20_000,
    retry: false,
  });
}

/** Shows the way to the chat to everybody who may use it, in the menus of the panel and of the themes. */
export function AiAccess() {
  const { data } = useAiStatus();
  const shown = !!data?.access;
  const count = data?.approvals ?? 0;

  useEffect(() => {
    if (data) access = data.access;
    document.documentElement.toggleAttribute('data-zeus-ai', shown);
    if (!shown) return removeMainLink('ai');
    setMainLink({
      id: 'ai',
      to: AI_PATH,
      icon: AI_ICON,
      label: () => translations.getTranslations().t('ai.nav', {}),
      count,
    });
  }, [data, shown, count]);

  return null;
}
