import { faImage } from '@fortawesome/free-solid-svg-icons';
import AccountCard, { ACCOUNT_CARD_ORDER, type AccountCardProps } from '@/elements/containers/AccountCard.tsx';
import Avatar from '@/elements/data-display/Avatar.tsx';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useAppearanceStore } from '../../core/look.ts';
import translations from '../../translations.ts';

/** Next to the upload of the panel, so people know where their picture comes from. */
export default function GravatarCard({ requireTwoFactorActivation }: AccountCardProps) {
  const z = translations.useTranslations();
  const { user } = useAuth();
  const enabled = useAppearanceStore((state) => state.panel.gravatar);
  if (!enabled || !user || user.avatar) return null;

  return (
    <AccountCard title='Gravatar' icon={faImage} order={ACCOUNT_CARD_ORDER.avatar} blocked={requireTwoFactorActivation}>
      <div className='flex flex-col items-start gap-4'>
        <Avatar size={96} name={user.username} />
        <p className='text-sm'>{z.t('avatars.text', {})}</p>
        <a href='https://gravatar.com' target='_blank' rel='noreferrer' className='text-sm underline'>
          {z.t('avatars.link', {})}
        </a>
      </div>
    </AccountCard>
  );
}
