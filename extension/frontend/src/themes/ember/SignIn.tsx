import { useGlobalStore } from '@/stores/global.ts';
import type { SignInProps } from '../../core/types.ts';
import { useLook, usePanelAppearance } from '../../core/look.ts';
import { usePanelPicture } from '../../core/pictures.ts';
import { HeroCanvas } from '../../scenes/ui/index.tsx';

export default function SignIn({ stock }: SignInProps) {
  const look = useLook();
  const { signIn, defaults } = usePanelAppearance();
  const picture = usePanelPicture(signIn.hero === 'picture' ? 'sign-in' : null);
  const app = useGlobalStore((state) => state.settings.app);

  return (
    <div className='zeus-sign-in' data-zeus-part='sign-in'>
      <aside>
        <HeroCanvas id={signIn.hero} tone={defaults.accent} moving={look.motion} focus={0.5} picture={picture} />
        <div>
          <h2>{signIn.title || app.name}</h2>
          {signIn.text && <p>{signIn.text}</p>}
        </div>
      </aside>
      <main>{stock}</main>
    </div>
  );
}
