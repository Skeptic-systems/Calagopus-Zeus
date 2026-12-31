import { useQuery } from '@tanstack/react-query';
import { useServerStore } from '@/stores/server.ts';
import { getGame, getPlayers, getShelves, queries } from './api.ts';

export function useGame(server: string) {
  return useQuery({ queryKey: queries.game(server), queryFn: () => getGame(server), staleTime: 60_000, retry: false });
}

/** Where this server can keep mods. */
export function useShelves(server: string, enabled: boolean) {
  return useQuery({
    queryKey: queries.shelves(server),
    queryFn: () => getShelves(server),
    enabled,
    staleTime: 60_000,
    retry: false,
  });
}

/** Only a running server is asked. */
export function usePlayers(server: string, enabled = true) {
  const running = useServerStore((state) => state.state === 'running' || state.state === 'starting');
  const query = useQuery({
    queryKey: queries.players(server),
    queryFn: () => getPlayers(server),
    enabled: enabled && running,
    refetchInterval: 12_000,
    retry: false,
  });
  return { ...query, running, status: running ? query.data : undefined };
}
