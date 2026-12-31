import type { z } from 'zod';
import { useEffect, useMemo } from 'react';
import { axiosInstance } from '@/api/axios.ts';
import { serverSchema } from '@/lib/schemas/server/server.ts';
import { parsePaginationFromApi } from '@/lib/serialization/api-transform.ts';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { useUserStore } from '@/stores/user.ts';

type Server = z.infer<typeof serverSchema>;

const NONE: Server[] = [];

/** The most servers the API of the panel hands out in one answer. */
export const MAX_PER_REQUEST = 100;

/** `own` are the servers somebody has access to, `others` the rest, which only admins get. */
export type Whose = 'own' | 'others' | 'all';

async function request(page: number, others: boolean, search?: string): Promise<Pagination<Server>> {
  const { data } = await axiosInstance.get('/api/client/servers', {
    params: { page, per_page: MAX_PER_REQUEST, search, other: others },
  });
  return parsePaginationFromApi(serverSchema, data.servers);
}

async function everyPage(others: boolean, search?: string): Promise<Server[]> {
  const first = await request(1, others, search);
  const pages = Math.ceil(first.total / MAX_PER_REQUEST);
  const rest = await Promise.all(
    Array.from({ length: Math.max(pages - 1, 0) }, (_, index) => request(index + 2, others, search)),
  );
  return [first, ...rest].flatMap((page) => page.data);
}

/**
 * All servers at once, in the shape of a single page, so that no list has a second one.
 * Without the permission to see the others the API answers with the own servers again. Those, and
 * servers that moved between two pages in the meantime, are only kept once.
 */
export async function loadServers(whose: Whose, search?: string): Promise<Pagination<Server>> {
  const lists = await Promise.all([
    whose === 'others' ? [] : everyPage(false, search),
    whose === 'own' ? [] : everyPage(true, search),
  ]);
  const data = [...new Map(lists.flat().map((server) => [server.uuid, server])).values()];

  return { total: data.length, perPage: Math.max(data.length, MAX_PER_REQUEST), page: 1, data };
}

/** Whether somebody gets the servers of the whole panel instead of only their own. */
export const useSeesAllServers = () => useAdminCan('servers.read');

/** Keeps the usage of these servers up to date in the store of the panel. */
export function useNodeUsage(servers: Server[] = NONE) {
  const subscribeToNode = useUserStore((state) => state.subscribeToNode);
  const nodes = [...new Set(servers.map((server) => server.nodeUuid))].sort().join(',');

  useEffect(() => {
    const stops = nodes ? nodes.split(',').map(subscribeToNode) : [];
    return () => {
      for (const stop of stops) stop();
    };
  }, [nodes, subscribeToNode]);
}

export const isOn = (state?: string) => state === 'running' || state === 'starting';

/** `unknown` only until the node has answered or failed. What it does not know counts as offline. */
export type Presence = 'online' | 'offline' | 'unknown';

export function usePresence(servers: Server[] = NONE): Map<string, Presence> {
  // One text for all servers, so that a new usage only renders the list when a server came or went.
  const all = useUserStore((store) =>
    servers
      .map(({ uuid, nodeUuid }): Presence => {
        const usage = store.serverResourceUsage[uuid];
        if (usage) return isOn(usage.state) ? 'online' : 'offline';
        return store._nodeFetchTimestamps.has(nodeUuid) || store.failedResourceNodes[nodeUuid] ? 'offline' : 'unknown';
      })
      .join(','),
  );

  return useMemo(() => {
    const states = all.split(',') as Presence[];
    return new Map(servers.map((server, index) => [server.uuid, states[index]]));
  }, [all, servers]);
}
