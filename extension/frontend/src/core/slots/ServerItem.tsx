// Inside this file the import below is the original, everywhere else it is this file (see overrides.ts).
import StockServerItem from '@/elements/servers/ServerItem.tsx';
import type { ServerCardProps } from '../types.ts';
import { useSeesAllServers } from '../servers.ts';
import { useActiveTheme } from '../themes.ts';

export default function ServerItem(props: ServerCardProps) {
  const Card = useActiveTheme()?.slots?.serverCard ?? StockServerItem;
  // Whoever has the one list never sees the groups, so there is nothing to add a server to.
  const hasGroups = !useSeesAllServers();

  return <Card {...props} showGroupAddButton={props.showGroupAddButton && hasGroups} />;
}
