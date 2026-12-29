import { axiosInstance, httpErrorToHuman } from '@/api/axios.ts';
import translations from '../../translations.ts';

export type Mode = 'yolo' | 'permission';
export type RunStatus = 'running' | 'done' | 'error' | 'cancelled';

export interface AiStatus {
  access: boolean;
  admin?: boolean;
  enabled?: boolean;
  mode?: Mode;
  images?: boolean;
  /** The service on the host answers. */
  running?: boolean;
  /** Codex is there. */
  installed?: boolean;
  /** Codex has an account. */
  connected?: boolean;
  approvals?: number;
  model?: string;
}

export interface ChatServer {
  uuid: string;
  identifier: string;
  name: string;
  egg: string;
  address: string | null;
}

export interface FoundServer extends ChatServer {
  node: string;
  owner: string;
  suspended: boolean;
}

export interface ChatSummary {
  id: string;
  title: string;
  created: number;
  updated: number;
  active_run: string | null;
  server: ChatServer | null;
  owner_id: string;
  owner_name: string;
  /** An admin has to allow something in this chat. */
  waiting: boolean;
}

export interface UserMessage {
  role: 'user';
  text: string;
  images: string[];
  ts: number;
  actor: string;
  /** Written by an admin in the chat of somebody else. */
  admin: boolean;
  server: string | null;
}

export interface AiMessage {
  role: 'assistant';
  run: string;
  items: Item[];
  status: RunStatus;
  ts: number;
  elevated: boolean;
  mode: Mode;
  error?: string | null;
  model?: string | null;
  finished?: number;
}

export type Message = UserMessage | AiMessage;

export interface Chat extends ChatSummary {
  messages: Message[];
}

export type ApprovalStatus = 'waiting' | 'allowed' | 'denied' | 'expired';

/** What Codex reports. The same id comes again when something about it changes. */
export type Item = { id: string } & (
  | { type: 'agent_message'; text?: string }
  | { type: 'reasoning'; text?: string }
  | {
      type: 'command_execution';
      command?: string;
      aggregated_output?: string | null;
      exit_code?: number | null;
      status?: string;
    }
  | {
      type: 'mcp_tool_call';
      server?: string;
      tool?: string;
      arguments?: unknown;
      result?: { content?: { type: string; text?: string }[] } | null;
      error?: { message?: string } | null;
      status?: string;
    }
  | { type: 'file_change'; changes?: { path?: string; kind?: string }[]; status?: string }
  | { type: 'web_search'; query?: string }
  | { type: 'todo_list'; items?: { text?: string; completed?: boolean }[] }
  | {
      type: 'approval';
      approval: string;
      action: string;
      summary: string;
      details: string;
      status: ApprovalStatus;
      by: string | null;
    }
  | { type: 'error'; message?: string }
  | { type: 'tool_call' }
);

export type ItemOf<T extends Item['type']> = Extract<Item, { type: T }>;

export interface Run {
  id: string;
  chat: string;
  status: RunStatus;
  next: number;
  error: string | null;
  model: string | null;
  items: Item[];
}

const CLIENT = '/api/client/zeus/ai';

export const queries = {
  status: ['zeus', 'ai', 'status'],
  chats: ['zeus', 'ai', 'chats'],
  chat: (id: string) => ['zeus', 'ai', 'chat', id],
  servers: (search: string) => ['zeus', 'ai', 'servers', search],
  admin: ['zeus', 'ai', 'admin'],
  models: ['zeus', 'ai', 'models'],
  account: ['zeus', 'ai', 'account'],
  audit: ['zeus', 'ai', 'audit'],
  document: (name: string) => ['zeus', 'ai', 'document', name],
};

const get = async <T>(path: string, params?: object): Promise<T> => (await axiosInstance.get(path, { params })).data;

export const getStatus = () => get<AiStatus>(`${CLIENT}/status`);
export const getServers = (search: string) =>
  get<{ servers: FoundServer[]; total: number }>(`${CLIENT}/servers`, { search });
export const getChats = async () => (await get<{ chats: ChatSummary[] }>(`${CLIENT}/chats`)).chats;
export const getChat = async (id: string) => (await get<{ chat: Chat }>(`${CLIENT}/chats/${id}`)).chat;
export const getRun = (id: string, after: number) => get<Run>(`${CLIENT}/runs/${id}`, { after });

export const createChat = async (): Promise<Chat> => (await axiosInstance.post(`${CLIENT}/chats`)).data.chat;
export const renameChat = (id: string, title: string) => axiosInstance.patch(`${CLIENT}/chats/${id}`, { title });
export const deleteChat = (id: string) => axiosInstance.delete(`${CLIENT}/chats/${id}`);
export const cancelRun = (id: string) => axiosInstance.post(`${CLIENT}/runs/${id}/cancel`);
export const answerApproval = (id: string, allow: boolean) =>
  axiosInstance.post(`${CLIENT}/approvals/${id}`, { allow });

export const sendMessage = async (
  chat: string,
  message: { text: string; images: string[]; server: string | null },
): Promise<Chat> => (await axiosInstance.post(`${CLIENT}/chats/${chat}/messages`, message)).data.chat;

export const imageUrl = (chat: string, image: string) => `${CLIENT}/chats/${chat}/images/${image}`;

/** The service on the host only speaks English. These are the errors people run into in daily use. */
export function problem(err: unknown): string {
  const text = httpErrorToHuman(err);
  const { t } = translations.getTranslations();
  const limit = /limit of (\d+) messages/i.exec(text);
  if (limit) return t('ai.errors.limit', { count: Number(limit[1]) });
  if (/busy with other chats/i.test(text)) return t('ai.errors.busy', {});
  if (/another chat of yours/i.test(text)) return t('ai.errors.otherChat', {});
  if (/still working in this chat/i.test(text)) return t('ai.errors.working', {});
  if (/not installed on this host/i.test(text)) return t('ai.errors.notInstalled', {});
  if (/not connected to an account/i.test(text)) return t('ai.errors.notConnected', {});
  if (/at most 5 MB/i.test(text)) return t('ai.errors.image', {});
  if (/already answered|not open anymore/i.test(text)) return t('ai.errors.answered', {});
  return text;
}

// Admin area ---------------------------------------------------------------------------------

/** Kinds of actions an admin can have to allow, as in `src/modules/ai/settings.rs`. */
export const ACTIONS = ['power', 'console', 'files', 'delete', 'startup', 'backups', 'reinstall', 'other'] as const;
export type Action = (typeof ACTIONS)[number];

export interface AiSettings {
  enabled: boolean;
  mode: Mode;
  roleModes: Record<string, Mode>;
  approvals: Action[];
  adminModel: string;
  adminEffort: string;
  userModel: string;
  userEffort: string;
  webSearch: boolean;
  images: boolean;
  maxParallel: number;
  maxPerUser: number;
  dailyLimit: number;
  runMinutes: number;
  retentionDays: number;
  blockedServers: string[];
  panelUrl: string;
}

export interface Bridge {
  build: string;
  running: number;
  panelUrl: string;
  approvals: number;
  codex: {
    version: string | null;
    path: string | null;
    managed: boolean;
    latest: string | null;
    outdated: boolean;
    previous: string | null;
    install: {
      status: 'idle' | 'running' | 'done' | 'error';
      version: string | null;
      error: string | null;
      done: number;
      total: number;
    };
  };
  login: {
    connected: boolean;
    status: 'idle' | 'starting' | 'waiting' | 'done' | 'error';
    url: string | null;
    code: string | null;
    error: string | null;
  };
}

export interface Overview {
  settings: AiSettings;
  /** The files of the service that came with this version of Zeus. */
  build: string;
  bridge: Bridge | null;
}

export interface Model {
  id: string;
  name: string;
  description: string;
  default: boolean;
  defaultEffort: string | null;
  efforts: string[];
}

export interface Account {
  type: string | null;
  plan: string | null;
  email: string | null;
  limits: { used: number; minutes: number | null; resetsAt: number | null }[];
}

export interface AiDocument {
  name: string;
  path: string;
  text: string;
  history: string[];
}

export type DocumentName = 'agents' | 'memory' | 'users';
export type AdminAction =
  | 'login'
  | 'login-cancel'
  | 'logout'
  | 'codex-check'
  | 'codex-install'
  | 'codex-rollback'
  | 'bridge-update'
  | 'stop';

const ADMIN = '/api/admin/zeus/ai';

export const getOverview = () => get<Overview>(ADMIN);
export const updateSettings = async (settings: AiSettings): Promise<AiSettings> =>
  (await axiosInstance.put(ADMIN, settings)).data.settings;
export const getModels = async () => (await get<{ models: Model[] }>(`${ADMIN}/models`)).models;
export const getAccount = async () => (await get<{ account: Account | null }>(`${ADMIN}/account`)).account;
export const getAudit = async () => (await get<{ lines: string[] }>(`${ADMIN}/audit`)).lines;
export const runAction = (action: AdminAction) => axiosInstance.post(`${ADMIN}/actions/${action}`);
export const getDocument = (name: DocumentName, version?: string) =>
  get<AiDocument>(`${ADMIN}/documents/${name}`, { version });
export const saveDocument = async (name: DocumentName, text: string): Promise<AiDocument> =>
  (await axiosInstance.put(`${ADMIN}/documents/${name}`, { text })).data;
