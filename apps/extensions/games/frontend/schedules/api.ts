import { axiosInstance } from '@/api/axios.ts';

export interface Defaults {
  /** Everything that is no game is also backed up while it is off. */
  whileOffline: boolean;
  /** `closed` is a game whose remote console is off. */
  chat: 'console' | 'remote' | 'closed' | 'none';
  schedules: { kind: 'restart' | 'backup'; hours: number[]; exists: boolean }[];
  /** How many schedules the server has besides these. */
  others: number;
  /** How many backups there is room for. */
  keep: number;
}

const url = (server: string) => `/api/client/servers/${server}/zeus/schedules`;

export const getDefaults = async (server: string) => (await axiosInstance.get<Defaults>(url(server))).data;

export const createDefaults = async (server: string) =>
  (await axiosInstance.post<{ backupLimit: number }>(url(server))).data;
