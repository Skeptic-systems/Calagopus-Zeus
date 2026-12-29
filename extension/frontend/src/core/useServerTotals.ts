import type { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { axiosInstance } from '@/api/axios.ts';
import { mbToBytes } from '@/lib/format/size.ts';
import { serverSchema } from '@/lib/schemas/server/server.ts';
import { parsePaginationFromApi } from '@/lib/serialization/api-transform.ts';
import { useUserStore } from '@/stores/user.ts';

type Server = z.infer<typeof serverSchema>;

/** The hero adds up the servers of one request. Accounts with more see the sum of these. */
const MAX_SERVERS = 100;

export interface Totals {
  /** Turns true once at least one node has answered. Until then nobody knows what is online. */
  loaded: boolean;
  servers: Server[];
  total: number;
  online: number;
  cpu: number;
  cpuLimit: number;
  memory: number;
  memoryLimit: number;
  disk: number;
  diskLimit: number;
  /** The server that will hit a limit first, if one is close. */
  tight: { server: Server; kind: 'memory' | 'disk' } | null;
}

/** 0 means no limit. One server without a limit makes the sum of the limits meaningless. */
const sumLimits = (limits: number[]) => (limits.includes(0) ? 0 : limits.reduce((sum, limit) => sum + limit, 0));

export function useServerTotals(): Totals {
  const { data } = useQuery({
    queryKey: ['zeus', 'servers'],
    queryFn: async () => {
      const { data } = await axiosInstance.get('/api/client/servers', { params: { page: 1, per_page: MAX_SERVERS } });
      return parsePaginationFromApi(serverSchema, data.servers);
    },
    staleTime: 30_000,
  });
  const usage = useUserStore((state) => state.serverResourceUsage);
  const subscribeToNode = useUserStore((state) => state.subscribeToNode);

  const nodes = [...new Set(data?.data.map((server) => server.nodeUuid))].sort().join(',');
  useEffect(() => {
    const stops = nodes ? nodes.split(',').map(subscribeToNode) : [];
    return () => {
      for (const stop of stops) stop();
    };
  }, [nodes, subscribeToNode]);

  return useMemo(() => {
    const servers = data?.data ?? [];
    const totals: Totals = {
      loaded: !!data && (servers.length === 0 || servers.some((server) => usage[server.uuid])),
      servers,
      total: data?.total ?? 0,
      online: 0,
      cpu: 0,
      memory: 0,
      disk: 0,
      cpuLimit: sumLimits(servers.map((server) => server.limits.cpu)),
      memoryLimit: mbToBytes(sumLimits(servers.map((server) => server.limits.memory))),
      diskLimit: mbToBytes(sumLimits(servers.map((server) => server.limits.disk))),
      tight: null,
    };

    let worst = 0.92;
    for (const server of servers) {
      const stats = usage[server.uuid];
      if (!stats) continue;
      const on = stats.state === 'running' || stats.state === 'starting';
      if (on) {
        totals.online++;
        totals.cpu += stats.cpuAbsolute;
        totals.memory += stats.memoryBytes;
      }
      totals.disk += stats.diskBytes;

      const shares = [
        ['memory', on && server.limits.memory > 0 ? stats.memoryBytes / mbToBytes(server.limits.memory) : 0],
        ['disk', server.limits.disk > 0 ? stats.diskBytes / mbToBytes(server.limits.disk) : 0],
      ] as const;
      for (const [kind, share] of shares) {
        if (share > worst) {
          worst = share;
          totals.tight = { server, kind };
        }
      }
    }
    return totals;
  }, [data, usage]);
}

type Sample = Record<'online' | 'cpu' | 'memory' | 'disk', number>;

const LENGTH = 60;
let samples: Sample[] = [];
let lastSample = 0;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/**
 * The course of the totals since the panel was opened. The API has no history over all servers,
 * so it is collected here, and stays while somebody moves through the panel.
 */
export function useTotalsHistory(totals: Totals): Sample[] {
  const history = useSyncExternalStore(subscribe, () => samples);
  const { loaded, online, cpu, memory, disk } = totals;

  useEffect(() => {
    if (!loaded) return;
    const now = Date.now();
    const sample = { online, cpu, memory, disk };
    // Several nodes answer shortly after each other, that is one sample.
    samples = now - lastSample < 5000 ? [...samples.slice(0, -1), sample] : [...samples, sample].slice(-LENGTH);
    if (now - lastSample >= 5000) lastSample = now;
    for (const listener of listeners) listener();
  }, [loaded, online, cpu, memory, disk]);

  return history;
}
