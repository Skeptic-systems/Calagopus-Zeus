import { useQuery, useQueryClient } from '@tanstack/react-query';
import { axiosInstance, httpErrorToHuman } from '@/api/axios.ts';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { getRoles } from '../../../../../core/frontend/roles.ts';
import translations from '../translations.ts';
import '../../../../../core/frontend/ui/ui.css';
import './roles.css';

interface RolesSettings {
  defaultRole: string | null;
}

const URL = '/api/admin/zeus/roles';
const queryKey = ['zeus', 'roles'];

export default function DefaultRoleCard() {
  const z = translations.useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const canUpdateRoles = useAdminCan('roles.update');
  const canUpdateUsers = useAdminCan('users.update');
  const { data: settings } = useQuery({
    queryKey,
    queryFn: async () => (await axiosInstance.get<RolesSettings>(URL)).data,
  });
  const { data: roles } = useQuery({ queryKey: [...queryKey, 'list'], queryFn: getRoles });
  if (!settings || !roles) return null;

  // Somebody who signs up must not become an admin that way.
  const options = roles.filter((role) => role.adminPermissions.length === 0);
  const chosen = options.some((role) => role.uuid === settings.defaultRole) ? settings.defaultRole : null;

  const change = async (defaultRole: string | null) => {
    queryClient.setQueryData(queryKey, { defaultRole });
    try {
      await axiosInstance.put(URL, { defaultRole });
      addToast(z.t('roles.saved', {}), 'success');
    } catch (err) {
      addToast(httpErrorToHuman(err), 'error');
    }
    await queryClient.invalidateQueries({ queryKey, exact: true });
  };

  return (
    <label className='zx zx-card zr-card'>
      <span>
        <b>{z.t('roles.default', {})}</b>
        <span>{z.t('roles.defaultText', {})}</span>
      </span>
      <select
        className='zx-input'
        value={chosen ?? ''}
        disabled={!canUpdateRoles || !canUpdateUsers}
        onChange={(event) => void change(event.target.value || null)}
      >
        <option value=''>{z.t('roles.none', {})}</option>
        {options.map((role) => (
          <option key={role.uuid} value={role.uuid}>
            {role.name}
          </option>
        ))}
      </select>
    </label>
  );
}
