import { z } from 'zod';
import { create } from 'zustand';
import type { UserSettingValue } from '@/lib/schemas/user/settings.ts';
import {
  clearUserSettingOverride,
  getUserSetting,
  removeUserSetting,
  setUserSetting,
  setUserSettingLocal,
  useUserSetting,
} from '@/lib/userSettings.ts';
import { useUserSettingsStore } from '@/stores/userSettings.ts';

/**
 * The look is everything a person can choose. It is put together from three layers:
 *
 *   panel default  <  personal choice  <  draft (only while somebody is editing)
 *
 * Fields that an admin locked skip the personal layer.
 */
export interface Look {
  theme: string;
  accent: string;
  background: string;
  hero: string;
  cards: string;
  corners: string;
  spacing: string;
  navigation: string;
  motion: boolean;
  tint: boolean;
}

export type LookField = keyof Look;

export const LOOK_FALLBACK: Look = {
  theme: 'ember',
  accent: '#FF4D61',
  background: 'oled',
  hero: 'temple',
  cards: 'scene',
  corners: 'round',
  spacing: 'airy',
  navigation: 'top',
  motion: true,
  tint: true,
};

export const LOOK_FIELDS = Object.keys(LOOK_FALLBACK) as LookField[];

export interface EggCard {
  scene?: string | null;
  tone?: string | null;
}

export interface SignIn {
  hero: string;
  title: string;
  text: string;
}

/** Delivered with index.html, so it is there before the first request. */
export interface PanelAppearance {
  defaults: Look;
  locked: string[];
  greeting: string;
  gravatar: boolean;
  eggs: Record<string, EggCard>;
  signIn: SignIn;
  customCss: string;
  epoch: number;
  pictureIds: string[];
  picturesVersion: string;
}

const EMPTY: PanelAppearance = {
  defaults: LOOK_FALLBACK,
  locked: [],
  greeting: '',
  gravatar: true,
  eggs: {},
  signIn: { hero: 'temple', title: '', text: '' },
  customCss: '',
  epoch: 0,
  pictureIds: [],
  picturesVersion: '',
};

interface AppearanceStore {
  panel: PanelAppearance;
  /** Replaces the whole look while it is set, used by the preview frame. */
  draft: Look | null;
  /** The personal picture that belongs to the draft. */
  draftPicture: string | null;
  /** The game light of the server page that is open. */
  tone: string | null;
}

export const useAppearanceStore = create<AppearanceStore>()(() => ({
  panel: EMPTY,
  draft: null,
  draftPicture: null,
  tone: null,
}));

export function setPanelAppearance(panel: Partial<PanelAppearance> | undefined) {
  useAppearanceStore.setState({
    panel: { ...EMPTY, ...panel, defaults: { ...LOOK_FALLBACK, ...panel?.defaults } },
  });
}

export const setDraft = (draft: Look | null, draftPicture: string | null = null) =>
  useAppearanceStore.setState({ draft, draftPicture });

export const LOOK_KEY = 'zeus::look';
export const PICTURE_KEY = 'zeus::picture';

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const id = z.string().regex(/^[a-z0-9-]{1,64}$/);

// Every field stands alone: one value that is no longer valid must not cost somebody the whole look.
const personalSchema = z.looseObject({
  epoch: z.number().catch(-1),
  theme: id.optional().catch(undefined),
  accent: color.optional().catch(undefined),
  background: id.optional().catch(undefined),
  hero: id.optional().catch(undefined),
  cards: id.optional().catch(undefined),
  corners: id.optional().catch(undefined),
  spacing: id.optional().catch(undefined),
  navigation: id.optional().catch(undefined),
  motion: z.boolean().optional().catch(undefined),
  tint: z.boolean().optional().catch(undefined),
});

export type PersonalLook = z.infer<typeof personalSchema>;

const NO_LOOK: PersonalLook = { epoch: -1 };

export function resolveLook(panel: PanelAppearance, personal: Partial<PersonalLook>): Look {
  const look = { ...panel.defaults } as Record<LookField, string | boolean>;
  if (personal.epoch !== panel.epoch) return look as unknown as Look;

  for (const field of LOOK_FIELDS) {
    const value = personal[field];
    if (value !== undefined && !panel.locked.includes(field)) look[field] = value;
  }
  return look as unknown as Look;
}

export function getLook(): Look {
  const { draft, panel } = useAppearanceStore.getState();
  return draft ?? resolveLook(panel, getUserSetting(LOOK_KEY, personalSchema, NO_LOOK));
}

export function useLook(): Look {
  const { draft, panel } = useAppearanceStore();
  const [personal] = useUserSetting(LOOK_KEY, personalSchema, NO_LOOK);
  return draft ?? resolveLook(panel, personal);
}

export function usePanelAppearance(): PanelAppearance {
  return useAppearanceStore((state) => state.panel);
}

export function useIsLocked(field: LookField): boolean {
  return useAppearanceStore((state) => state.panel.locked.includes(field));
}

/** Runs whenever the look may have changed, whatever the reason. */
export function subscribeLook(callback: () => void): () => void {
  const stops = [useAppearanceStore.subscribe(callback), useUserSettingsStore.subscribe(callback)];
  return () => {
    for (const stop of stops) stop();
  };
}

/** Only what differs from the panel is stored, so later changes of the default still reach people. */
export function toPersonal(look: Look, panel: PanelAppearance): PersonalLook {
  const personal: Record<string, unknown> = { epoch: panel.epoch };
  for (const field of LOOK_FIELDS) {
    if (look[field] !== panel.defaults[field] && !panel.locked.includes(field)) personal[field] = look[field];
  }
  return personal as PersonalLook;
}

export type SaveScope = 'account' | 'device';

function save(key: string, value: UserSettingValue, scope: SaveScope) {
  if (scope === 'device') {
    setUserSettingLocal(key, value);
    return;
  }
  clearUserSettingOverride(key);
  setUserSetting(key, value);
}

export function saveLook(look: Look, scope: SaveScope) {
  save(LOOK_KEY, toPersonal(look, useAppearanceStore.getState().panel) as UserSettingValue, scope);
}

/** Changes single fields and leaves the rest and the place it is saved in as they are. */
export function patchLook(patch: Partial<Look>) {
  const { panel } = useAppearanceStore.getState();
  setUserSetting(LOOK_KEY, toPersonal({ ...getLook(), ...patch }, panel) as UserSettingValue);
}

export function resetLook() {
  for (const key of [LOOK_KEY, PICTURE_KEY]) {
    clearUserSettingOverride(key);
    removeUserSetting(key);
  }
}

const pictureSchema = z.string().max(16384);

export function usePersonalPicture(): string {
  const { draft, draftPicture } = useAppearanceStore();
  const [picture] = useUserSetting(PICTURE_KEY, pictureSchema, '');
  return draft ? (draftPicture ?? '') : picture;
}

export const savePersonalPicture = (picture: string, scope: SaveScope) => save(PICTURE_KEY, picture, scope);
