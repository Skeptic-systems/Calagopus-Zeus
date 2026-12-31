import { ArrowsOutIcon, GithubLogoIcon } from '@phosphor-icons/react/ssr';
import Archipelago from '@/components/Archipelago.tsx';
import Atlas from '@/components/Atlas.tsx';
import Dawn from '@/components/Dawn.tsx';
import { Ember, Games, Hypnos } from '@/components/Features.tsx';
import InstallCommand from '@/components/InstallCommand.tsx';

const GITHUB = 'https://github.com/Skeptic-systems/Calagopus-Zeus';

export default function Page() {
  return (
    <>
      <header className='nav'>
        <a href='#top' className='nav-logo'>
          <img src='/logo.png' alt='Zeus' width={1200} height={306} />
        </a>
        <nav aria-label='Page'>
          <a href='#demo'>Demo</a>
          <a href='#extensions'>Extensions</a>
          <a href='#islands'>Islands</a>
          <a href='#install'>Install</a>
        </nav>
        <a href={GITHUB} className='nav-github'>
          <GithubLogoIcon weight='fill' aria-hidden='true' /> GitHub
        </a>
      </header>

      <main id='top'>
        <section className='hero'>
          <Archipelago />
          <div className='hero-text'>
            <h1>Every server is an island.</h1>
            <p>
              Zeus is a set of five extensions for the Calagopus Panel. Every game gets its own island, and its lights
              are on while the server runs.
            </p>
            <div className='actions'>
              <a href='#demo' className='cta main'>
                Try the demo
              </a>
              <a href='#install' className='cta'>
                Install Zeus
              </a>
            </div>
          </div>
        </section>

        <section id='demo' className='demo-section'>
          <div className='wrap head'>
            <h2>Take the panel for a spin</h2>
            <p>
              This is the real panel with all five extensions, admin area included. Only the servers behind it are made
              up, and they live in your browser. Nothing you do here can break anything.
            </p>
            <a href='/demo' className='more'>
              <ArrowsOutIcon aria-hidden='true' /> Open in full size
            </a>
          </div>
          <div className='demo-frame'>
            <iframe src='/demo' title='Live demo of the panel with Zeus' loading='lazy' />
          </div>
        </section>

        <section id='extensions' className='extensions'>
          <div className='wrap head'>
            <h2>Five extensions, pick yours</h2>
            <p>Each one works on its own. The installer asks which you want, and only those become part of your panel.</p>
          </div>
          <Ember />
          <Games />
          <div className='wrap ai'>
            <div className='feature-text'>
              <h3>Zeus AI</h3>
              <p>
                Codex works right inside the panel. It reads the console, finds the cause, changes files and restarts
                servers. It uses your ChatGPT subscription, so there is no API key and no bill per message.
              </p>
              <dl>
                <div>
                  <dt>Permission mode</dt>
                  <dd>Users reach only what their own rights allow, and bigger changes wait for an OK.</dd>
                </div>
                <div>
                  <dt>Yolo mode</dt>
                  <dd>
                    The AI runs as root on the host and asks nobody. Give it only to people you would hand your server
                    to.
                  </dd>
                </div>
              </dl>
            </div>
            <figure className='talk'>
              <p className='talk-user'>The server lags since yesterday. Can you have a look?</p>
              <ul>
                <li>
                  <span>Read console</span> <code>Can’t keep up! Running 2014ms behind</code>
                </li>
                <li>
                  <span>Read file</span> <code>server.properties</code>
                </li>
                <li>
                  <span>Files changed</span>{' '}
                  <code>
                    view-distance <del>16</del> <ins>8</ins>
                  </code>
                </li>
              </ul>
              <p>
                The view distance was set to 16 chunks, twice as much as this server can handle. I set it to 8. It takes
                effect with the next restart.
              </p>
              <figcaption>An example of a chat. Try your own in the demo, under AI.</figcaption>
            </figure>
          </div>
          <Hypnos />
          <div className='wrap roles'>
            <h3>Zeus Roles</h3>
            <p>
              Everyone who signs up starts with the role you chose. That is all it does, and you never have to hand out
              the same rights by hand again.
            </p>
          </div>
        </section>

        <section id='islands' className='islands'>
          <Atlas />
        </section>

        <section id='install' className='install'>
          <Dawn />
          <div className='wrap install-text'>
            <h2>Bring your servers to Olympus</h2>
            <p>Run this on the host of your panel, on Ubuntu or Debian. It finds the panel and asks what to install.</p>
            <InstallCommand />
            <dl>
              <div>
                <dt>Works with</dt>
                <dd>Calagopus 1.3.0, with or without Docker</dd>
              </div>
              <div>
                <dt>Needs</dt>
                <dd>10 GB of free disk space, 15 GB without Docker</dd>
              </div>
              <div>
                <dt>Updates</dt>
                <dd>One click in the panel, under Admin, Updates</dd>
              </div>
            </dl>
          </div>
        </section>
      </main>

      <footer className='footer'>
        <div className='wrap'>
          <p>
            Zeus is free and open source under the <a href={`${GITHUB}/blob/main/LICENSE`}>MIT license</a>. It is an
            independent project for the <a href='https://github.com/calagopus/panel'>Calagopus Panel</a>. Names of games
            belong to their owners.
          </p>
          <nav aria-label='More'>
            <a href={GITHUB}>GitHub</a>
            <a href={`${GITHUB}/releases`}>Releases</a>
          </nav>
        </div>
      </footer>
    </>
  );
}
