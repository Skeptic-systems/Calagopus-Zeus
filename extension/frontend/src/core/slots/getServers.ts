import { loadServers } from '../servers.ts';

/** Takes the place of the paged request of the panel (see overrides.ts). `other` left out means all. */
export default (_page: number, search?: string, other?: boolean | 'all') =>
  loadServers(other === true ? 'others' : other === false ? 'own' : 'all', search);
