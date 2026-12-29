import { axiosInstance } from '@/api/axios.ts';
import type { PanelAppearance } from '../../../core/look.ts';

/** Everything an admin can set. Uploaded pictures are part of it, public pages load them later. */
export interface AppearanceSettings extends Omit<PanelAppearance, 'pictureIds' | 'picturesVersion'> {
  pictures: Record<string, string>;
}

const PATH = '/api/admin/zeus/appearance';

export async function getAppearance(): Promise<{ appearance: AppearanceSettings; personalLooks: number }> {
  return (await axiosInstance.get(PATH)).data;
}

export async function updateAppearance(appearance: AppearanceSettings): Promise<AppearanceSettings> {
  return (await axiosInstance.put(PATH, appearance)).data.appearance;
}

export async function resetPersonalLooks(): Promise<number> {
  return (await axiosInstance.post(`${PATH}/reset`)).data.epoch;
}

/** The same settings in the form that every page of the panel gets. */
export function toPanel({ pictures, ...settings }: AppearanceSettings, picturesVersion: string): PanelAppearance {
  return { ...settings, pictureIds: Object.keys(pictures), picturesVersion };
}
