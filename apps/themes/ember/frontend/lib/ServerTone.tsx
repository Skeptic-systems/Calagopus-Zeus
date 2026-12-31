import { useEffect } from 'react';
import { useServerStore } from '@/stores/server.ts';
import { useEggLook } from './eggs.ts';
import { useAppearanceStore } from './look.ts';

/** Tells the look which game is open. Sits on every server page and shows nothing. */
export default function ServerTone() {
  const tone = useEggLook(useServerStore((state) => state.server.egg))?.tone ?? null;

  useEffect(() => {
    useAppearanceStore.setState({ tone });
    return () => useAppearanceStore.setState({ tone: null });
  }, [tone]);

  return null;
}
