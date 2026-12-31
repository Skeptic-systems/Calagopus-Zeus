import type { ComponentProps } from 'react';
import { makeComponentHookable } from 'shared';
import type StockCard from '@/elements/data-display/PreviewCard.tsx';
import Card from '@/elements/data-display/Card.tsx';

/** The cards of the extensions stay as they are, instead of growing over their neighbours on hover. */
function PreviewCard({ preview: _preview, openDelay: _delay, ...card }: ComponentProps<typeof StockCard>) {
  return <Card {...card} />;
}

export default makeComponentHookable(PreviewCard);
