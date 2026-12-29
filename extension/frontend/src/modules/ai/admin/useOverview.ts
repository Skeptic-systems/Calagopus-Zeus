import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useToast } from '@/providers/ToastProvider.tsx';
import { type AdminAction, getOverview, problem, queries, runAction } from '../api.ts';

/** The settings and the state of the host. Asked more often while something is going on there. */
export function useOverview() {
  return useQuery({
    queryKey: queries.admin,
    queryFn: getOverview,
    refetchInterval: ({ state }) => {
      const bridge = state.data?.bridge;
      const busy =
        bridge?.codex.install.status === 'running' ||
        bridge?.login.status === 'starting' ||
        bridge?.login.status === 'waiting';
      return busy ? 1500 : 10_000;
    },
  });
}

export function useAction() {
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [running, setRunning] = useState<AdminAction | null>(null);

  const run = async (action: AdminAction, done?: string) => {
    setRunning(action);
    try {
      await runAction(action);
      if (done) addToast(done, 'success');
      await queryClient.invalidateQueries({ queryKey: ['zeus', 'ai'] });
    } catch (err) {
      addToast(problem(err), 'error');
    } finally {
      setRunning(null);
    }
  };
  return { run, running };
}
