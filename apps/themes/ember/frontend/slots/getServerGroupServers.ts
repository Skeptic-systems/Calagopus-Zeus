// Inside this file the import below is the original, everywhere else it is this file (see overrides.ts).
import getServerGroupServers from '@/api/me/servers/groups/getServerGroupServers.ts';
import { MAX_PER_REQUEST } from '../lib/servers.ts';

/** A group holds as many servers as fit into one request, so it never needs a second page. */
const getWholeGroup: typeof getServerGroupServers = (group, page, search, perPage = MAX_PER_REQUEST) =>
  getServerGroupServers(group, page, search, perPage);

export default getWholeGroup;
