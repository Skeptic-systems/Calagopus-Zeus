// Inside this file the import below is the original, everywhere else it is this file (see overrides.ts).
import StockServerItem from '@/elements/servers/ServerItem.tsx';
import type { ServerCardProps } from '../types.ts';
import { useActiveTheme } from '../themes.ts';

export default function ServerItem(props: ServerCardProps) {
  const Card = useActiveTheme()?.slots?.serverCard ?? StockServerItem;

  return <Card {...props} />;
}
