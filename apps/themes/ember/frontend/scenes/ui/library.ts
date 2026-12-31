import { useSyncExternalStore } from 'react';

/** The islands are a lot of code, so they are loaded when the first one is needed. */
export type Library = typeof import('../library/index.ts');

let library: Library | null = null;
let loading: Promise<Library> | null = null;
const listeners = new Set<() => void>();

export function loadLibrary(): Promise<Library> {
  loading ??= import('../library/index.ts').then(
    (loaded) => {
      library = loaded;
      for (const listener of listeners) listener();
      return loaded;
    },
    (err) => {
      loading = null;
      throw err;
    },
  );
  return loading;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  loadLibrary().catch((err) => console.error('zeus: the scenes could not be loaded', err));
  return () => listeners.delete(listener);
};

export const useLibrary = () => useSyncExternalStore(subscribe, () => library);
