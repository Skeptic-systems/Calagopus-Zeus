import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useToast } from '@/providers/ToastProvider.tsx';
import translations from '../../../translations.ts';
import { type Action, answerApproval, type ItemOf, problem, queries } from '../api.ts';

/** Something the AI may only do when an admin agrees. It waits until then. */
export default function ApprovalCard({ item, admin }: { item: ItemOf<'approval'>; admin: boolean }) {
  const z = translations.useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const waiting = item.status === 'waiting';

  const answer = async (allow: boolean) => {
    setBusy(true);
    try {
      await answerApproval(item.approval, allow);
      void queryClient.invalidateQueries({ queryKey: queries.status });
      void queryClient.invalidateQueries({ queryKey: queries.chats });
    } catch (err) {
      addToast(problem(err), 'error');
      setBusy(false);
    }
  };

  return (
    <section className='za-approval' data-status={item.status}>
      <header>
        <h3>
          <small>{z.t(`ai.actions.${item.action as Action}`, {})}</small>
          {item.summary}
        </h3>
        <span>
          {item.status === 'waiting' && z.t(admin ? 'ai.approval.waiting' : 'ai.approval.waitingForAdmin', {})}
          {item.status === 'allowed' && z.t('ai.approval.allowed', { name: item.by ?? '' })}
          {item.status === 'denied' && z.t('ai.approval.denied', { name: item.by ?? '' })}
          {item.status === 'expired' && z.t('ai.approval.expired', {})}
        </span>
      </header>
      {item.details && <pre>{item.details}</pre>}
      {waiting && admin && (
        <div className='zx-actions'>
          <button type='button' className='zx-button zx-button-main' disabled={busy} onClick={() => void answer(true)}>
            {z.t('ai.approval.allow', {})}
          </button>
          <button type='button' className='zx-button' disabled={busy} onClick={() => void answer(false)}>
            {z.t('ai.approval.deny', {})}
          </button>
        </div>
      )}
    </section>
  );
}
