import { useEffect } from 'react';
import { create } from 'zustand';
import { axiosInstance } from '@/api/axios.ts';
import { hasModule } from '../../../../../core/frontend/modules.ts';

interface Count {
  players: number;
  max: number;
}

/** The numbers of players of many servers at once, from the module `olympia`. */
const getCounts = async (servers: string[]): Promise<Record<string, Count>> =>
  (await axiosInstance.get('/api/client/zeus/olympia/status', { params: { servers: servers.join(',') } })).data.servers;

/** Every card of the dashboard asks for itself, but the panel is only asked once for all of them. */
const wanted = new Map<string, number>();
const useCounts = create<{ counts: Record<string, Count> }>(() => ({ counts: {} }));
let timer: ReturnType<typeof setTimeout> | undefined;
let next = 0;
/** The panel refused, so it is left alone for a while. */
let pause = 0;

const EVERY = 20_000;
const AT_ONCE = 100;

function plan(delay: number) {
  const due = Date.now() + delay;
  if (timer && next <= due) return;
  clearTimeout(timer);
  next = due;
  timer = setTimeout(() => {
    timer = undefined;
    void ask();
  }, delay);
}

async function ask() {
  const servers = [...wanted.keys()];
  if (servers.length === 0) return;
  if (document.hidden || Date.now() < pause) return plan(EVERY);

  const parts = Array.from({ length: Math.ceil(servers.length / AT_ONCE) }, (_, part) =>
    servers.slice(part * AT_ONCE, (part + 1) * AT_ONCE),
  );
  try {
    const answers = await Promise.all(parts.map(getCounts));
    useCounts.setState({ counts: Object.assign({}, ...answers) });
  } catch {
    pause = Date.now() + 3 * EVERY;
  }
  plan(EVERY);
}

/** For the server cards of themes. Nothing while the server is off or does not tell. */
export function usePlayerCount(server: string, running: boolean) {
  useEffect(() => {
    if (!running || !hasModule('olympia')) return;
    wanted.set(server, (wanted.get(server) ?? 0) + 1);
    // A moment later, so that all cards of a page end up in the same request.
    plan(150);
    return () => {
      const left = (wanted.get(server) ?? 1) - 1;
      if (left > 0) wanted.set(server, left);
      else wanted.delete(server);
    };
  }, [server, running]);

  const count = useCounts((state) => state.counts[server]);
  return running ? count : undefined;
}
