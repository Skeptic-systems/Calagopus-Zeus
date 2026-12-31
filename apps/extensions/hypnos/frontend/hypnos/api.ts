import { axiosInstance } from '@/api/axios.ts';

export interface HypnosSettings {
  enabled: boolean;
  /** Days without a player, 0 never stops a server. */
  stopDays: number;
  /** Days without a player, 0 never suspends a server. */
  suspendDays: number;
  shrink: boolean;
  traffic: boolean;
}

export type Seen = 'no-game' | 'offline' | 'players' | 'empty' | 'quiet' | 'busy' | 'unclear';

export interface WatchedServer {
  uuid: string;
  name: string;
  node: string;
  seen: Seen;
  players: number | null;
  exempt: boolean;
  idleSeconds: number;
  lastPlayer: string | null;
  stopped: string | null;
  /** Suspended by Hypnos. */
  asleep: string | null;
  /** Suspended by anybody. */
  suspended: boolean;
  /** In MiB. */
  disk: number;
  diskBefore: number | null;
}

export interface HypnosOverview {
  settings: HypnosSettings;
  servers: WatchedServer[];
}

const ADMIN = '/api/admin/zeus/hypnos';

export const queryKey = ['zeus', 'hypnos'];
export const getOverview = async (): Promise<HypnosOverview> => (await axiosInstance.get(ADMIN)).data;
export const updateSettings = async (settings: HypnosSettings): Promise<Pick<HypnosOverview, 'settings'>> =>
  (await axiosInstance.put(ADMIN, settings)).data;
export const setExempt = (server: string, exempt: boolean) =>
  axiosInstance.put(`${ADMIN}/servers/${server}/exempt`, { exempt });
export const wake = (server: string) => axiosInstance.post(`${ADMIN}/servers/${server}/wake`);
