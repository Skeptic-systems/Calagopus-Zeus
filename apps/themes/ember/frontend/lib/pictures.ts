import { useEffect } from 'react';
import { create } from 'zustand';
import { axiosInstance } from '@/api/axios.ts';
import { usePanelAppearance } from './look.ts';

/** Pictures an admin uploaded. They are not part of index.html and are loaded when one is shown. */
interface PictureStore {
  version: string | null;
  pictures: Record<string, string>;
}

const usePictureStore = create<PictureStore>()(() => ({ version: null, pictures: {} }));

export const setPanelPictures = (version: string, pictures: Record<string, string>) =>
  usePictureStore.setState({ version, pictures });

async function loadPictures(version: string) {
  if (usePictureStore.getState().version === version) return;
  // Marked first, so that ten cards do not send ten requests.
  usePictureStore.setState({ version });
  try {
    const { data } = await axiosInstance.get('/api/zeus/appearance/pictures', { params: { v: version } });
    usePictureStore.setState({ pictures: data.pictures });
  } catch (err) {
    console.error('zeus: the pictures could not be loaded', err);
  }
}

/** `id` is the uuid of an egg, `hero` or `sign-in`. */
export function usePanelPicture(id: string | null): string | null {
  const { pictureIds, picturesVersion } = usePanelAppearance();
  const wanted = id !== null && pictureIds.includes(id);
  const picture = usePictureStore((state) => (id ? state.pictures[id] : undefined));

  useEffect(() => {
    if (wanted) void loadPictures(picturesVersion);
  }, [wanted, picturesVersion]);

  return wanted ? (picture ?? null) : null;
}
