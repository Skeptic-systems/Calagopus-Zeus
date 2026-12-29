import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import sendPowerAction from '@/api/server/sendPowerAction.ts';
import updateVariables from '@/api/server/startup/updateVariables.ts';
import Switch from '@/elements/input/Switch.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useServerStore, useServerStoreApi } from '@/stores/server.ts';
import translations from '../../../translations.ts';
import { type Game, type Reset, problem, queries, resetGame } from '../api.ts';
import { useLabel } from '../words.ts';
import { stopped } from './power.ts';

/** The largest seed that every game takes. */
const MAX_SEED = 2_147_483_647;
const randomSeed = () => `${1 + Math.floor(Math.random() * (MAX_SEED - 1))}`;

export default function ResetCard({ server, game }: { server: string; game: Game }) {
  const z = translations.useTranslations();
  const label = useLabel();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const canCycle = useServerCan(['control.start', 'control.stop'], false);
  const canVariables = useServerCan('startup.update');
  const store = useServerStoreApi();
  const running = useServerStore((state) => state.state !== 'offline');
  const [asked, setAsked] = useState<Reset | null>(null);
  const [seed, setSeed] = useState(true);
  const [busy, setBusy] = useState<'stop' | 'reset' | 'start' | null>(null);

  const run = async (reset: Reset) => {
    const wasRunning = store.getState().state !== 'offline';
    let off = false;
    try {
      if (wasRunning) {
        setBusy('stop');
        await sendPowerAction(server, 'stop');
        if (!(await stopped(store))) {
          addToast(z.t('olympia.reset.notStopped', {}), 'error');
          return;
        }
        off = true;
      }
      setBusy('reset');
      const removed = await resetGame(server, reset.id);
      if (reset.seed && seed && canVariables) {
        await updateVariables(server, [{ envVariable: reset.seed, value: randomSeed() }]);
        void queryClient.invalidateQueries({ queryKey: queries.variables(server) });
      }
      addToast(z.t(removed > 0 ? 'olympia.reset.done' : 'olympia.reset.nothing', {}), 'success');
    } catch (err) {
      addToast(problem(err), 'error');
    } finally {
      // It ran before, so it runs again.
      if (off) {
        setBusy('start');
        await sendPowerAction(server, 'start').catch((err) => addToast(problem(err), 'error'));
      }
      setBusy(null);
    }
  };

  const blocked = running && !canCycle;
  return (
    <section className='zx-card'>
      <header className='zx-card-head'>
        <h2>{z.t('olympia.reset.title', {})}</h2>
      </header>
      {game.resets.map((reset) => (
        <div key={reset.id} className='zx-row zg-row zg-reset'>
          <div>
            <h3>{label(reset.label)}</h3>
            <p>{label(reset.text)}</p>
          </div>
          <div className='zx-row-control'>
            <button
              type='button'
              className='zx-button zx-danger'
              disabled={!!busy || blocked}
              onClick={() => setAsked(reset)}
            >
              {label(reset.label)}
            </button>
          </div>
        </div>
      ))}
      {(busy || blocked) && (
        <p className='zg-empty' role='status'>
          {z.t(busy ? `olympia.reset.${busy}Now` : 'olympia.reset.blocked', {})}
        </p>
      )}

      <ConfirmationModal
        opened={!!asked}
        onClose={() => setAsked(null)}
        title={asked ? label(asked.label) : ''}
        confirm={asked ? label(asked.label) : ''}
        onConfirmed={() => {
          if (asked) void run(asked);
          setAsked(null);
        }}
      >
        <div className='zx zg zg-ask'>
          <p>{label(asked?.text)}</p>
          <p>{z.t(running ? 'olympia.reset.askRunning' : 'olympia.reset.ask', {})}</p>
          {asked?.seed && asked.seed in game.variables && canVariables && (
            <label className='zx-switch'>
              <span>{z.t('olympia.reset.seed', {})}</span>
              <Switch checked={seed} onChange={(event) => setSeed(event.currentTarget.checked)} />
            </label>
          )}
        </div>
      </ConfirmationModal>
    </section>
  );
}
