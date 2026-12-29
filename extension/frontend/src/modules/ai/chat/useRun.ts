import { useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { useEffect, useState } from 'react';
import { getRun, type Item, queries } from '../api.ts';

export interface LiveRun {
  id: string;
  items: Item[];
  /** While it runs this can also be a hint that passes, such as a lost connection. */
  error: string | null;
}

const PAUSE = 700;
const PAUSE_HIDDEN = 5000;

/** Follows a run while it is going on and loads the finished chat afterwards. */
export function useRun(chat: string | undefined, run: string | null | undefined): LiveRun | null {
  const queryClient = useQueryClient();
  const [live, setLive] = useState<LiveRun | null>(null);

  useEffect(() => {
    if (!chat || !run) return;
    const items = new Map<string, Item>();
    let after = 0;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queries.chat(chat) }),
        queryClient.invalidateQueries({ queryKey: queries.chats }),
      ]);

    const step = async () => {
      try {
        const state = await getRun(run, after);
        if (stopped) return;
        after = state.next;
        for (const item of state.items) items.set(item.id, item);
        setLive({ id: run, items: [...items.values()], error: state.error });
        if (state.status !== 'running') return void (await finish());
      } catch (err) {
        if (stopped) return;
        // The service does not know the run anymore, so the chat has the result.
        if (isAxiosError(err) && err.response?.status === 404) return void (await finish());
      }
      if (!stopped) timer = setTimeout(step, document.hidden ? PAUSE_HIDDEN : PAUSE);
    };
    void step();

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [chat, run, queryClient]);

  return live && live.id === run ? live : null;
}
