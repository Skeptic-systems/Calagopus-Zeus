'use client';

import { type CSSProperties, useState } from 'react';
import type { HeroId } from '@scenes/hero.ts';
import { useLibrary } from '@/lib/library.ts';
import { HeroPicture, Island } from './Dots.tsx';

const ACCENTS = [
  ['Ember', '#FF4D61'],
  ['Zeus', '#74D0FF'],
  ['Moss', '#5FD38A'],
  ['Honey', '#F7B733'],
  ['Orchid', '#B48CFF'],
  ['Coral', '#FF8A5C'],
  ['Marble', '#E6E8F0'],
] as const;

const HEROES: readonly (readonly [HeroId, string])[] = [
  ['temple', 'Temple'],
  ['ribbon', 'Ribbon'],
  ['horizon', 'Horizon'],
];

export function Ember() {
  const [tone, setTone] = useState<string>(ACCENTS[0][1]);
  const [hero, setHero] = useState<HeroId>('temple');
  return (
    <div className='ember' style={{ '--tone': tone } as CSSProperties}>
      <div className='ember-picture'>
        <HeroPicture id={hero} tone={tone} moving quietLeft focus={0.72} />
      </div>
      <div className='wrap'>
        <div className='feature-text'>
          <h3>Zeus Ember</h3>
          <p>
            A dark theme drawn in dots. Admins set the default, and everyone can pick their own colour, hero and
            corners. This picture is not a video: the panel draws it live, in whatever colour you choose.
          </p>
          <div className='ember-controls'>
            <div className='site-swatches' role='group' aria-label='Colour'>
              {ACCENTS.map(([name, color]) => (
                <button key={color} type='button' aria-label={name} title={name} aria-pressed={tone === color} style={{ background: color }} onClick={() => setTone(color)} />
              ))}
            </div>
            <div className='site-choice' role='group' aria-label='Hero'>
              {HEROES.map(([id, label]) => (
                <button key={id} type='button' aria-pressed={hero === id} onClick={() => setHero(id)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const RESTARTS = [5, 10];
const BACKUPS = [0, 3, 6, 9, 12, 15, 18, 21];
const time = (minutes: number) =>
  `${String(Math.floor((((minutes % 1440) + 1440) % 1440) / 60)).padStart(2, '0')}:${String(((minutes % 60) + 60) % 60).padStart(2, '0')}`;

/** Every message of a day, as the default schedules send them. */
const MESSAGES = [
  ...RESTARTS.map((hour) => [hour, 'The server will restart', 'The server is restarting now!'] as const),
  ...[...BACKUPS.slice(1), 24].map(
    (hour) => [hour, 'The server will make a backup', 'The server is making a backup now, there may be some lag.'] as const,
  ),
]
  .flatMap(([hour, soon, now]) => [
    { at: hour * 60 - 10, text: `${soon} in 10 minutes.` },
    { at: hour * 60 - 5, text: `${soon} in 5 minutes.` },
    { at: hour * 60, text: now },
  ])
  .sort((a, b) => a.at - b.at);

export function Games() {
  const [minute, setMinute] = useState(5 * 60 - 5);
  const scene = useLibrary()?.sceneById('minecraft');
  const restarting = RESTARTS.some((hour) => minute === hour * 60);
  const heard = MESSAGES.filter(({ at }) => at <= minute).slice(-4);
  return (
    <div className='wrap games'>
      <div className='games-top'>
        <div className='feature-text'>
          <h3>Zeus Games</h3>
          <p>
            Players, settings, whitelists and wipes for 285 games, and mods with one click for Minecraft, ARK, Rust,
            Valheim and Satisfactory.
          </p>
          <p>
            One button adds the schedules every server should have. Drag through a day on a Minecraft server to see what
            your players see.
          </p>
        </div>
        <div className='games-island'>{scene && <Island scene={scene} on={!restarting} moving pixel={3} />}</div>
      </div>
      <div className='day'>
        <div className='day-track' aria-hidden='true'>
          {BACKUPS.map((hour) => (
            <i key={hour} data-kind='backup' style={{ left: `${(hour / 24) * 100}%` }} />
          ))}
          {RESTARTS.map((hour) => (
            <i key={`r${hour}`} data-kind='restart' style={{ left: `${(hour / 24) * 100}%` }} />
          ))}
        </div>
        <input type='range' min={0} max={1435} step={5} value={minute} onChange={(event) => setMinute(Number(event.target.value))} aria-label='Time of day' aria-valuetext={time(minute)} />
        <div className='day-foot'>
          <output>{time(minute)}</output>
          <span data-kind='backup'>Backup, the newest 5 are kept</span>
          <span data-kind='restart'>Restart, while most people sleep</span>
        </div>
      </div>
      <ul className='day-chat'>
        {heard.map(({ at, text }) => (
          <li key={at} data-now={at === minute || undefined}>
            <time>{time(at)}</time> [Server] {text}
          </li>
        ))}
        {heard.length === 0 && <li>Quiet so far. The next backup is at 03:00.</li>}
      </ul>
    </div>
  );
}

export function Hypnos() {
  const [days, setDays] = useState(9);
  const scene = useLibrary()?.sceneById('palworld');
  const stage = days < 14 ? 'awake' : days < 21 ? 'stopped' : 'suspended';
  const text = {
    awake: ['Running', `Nobody has played for ${days} ${days === 1 ? 'day' : 'days'}. Hypnos stops the server in ${14 - days}.`],
    stopped: ['Stopped', 'The lights are out, and memory and CPU are free again. The owner can start it at any time.'],
    suspended: ['Suspended', 'It only keeps the disk space it really uses. An admin can wake it up, with its old limits.'],
  }[stage];
  return (
    <div className='wrap hypnos' data-stage={stage}>
      <div className='hypnos-island'>{scene && <Island scene={scene} on={stage === 'awake'} moving pixel={3} />}</div>
      <div className='feature-text'>
        <h3>Zeus Hypnos</h3>
        <p>
          Most servers are forgotten, not deleted. Hypnos asks the game who is playing and puts the empty ones to sleep.
        </p>
        <div className='hypnos-days'>
          <label htmlFor='days'>
            Days without a player <b>{days}</b>
          </label>
          <input id='days' type='range' min={0} max={28} value={days} onChange={(event) => setDays(Number(event.target.value))} />
          <div className='hypnos-marks' aria-hidden='true'>
            <span style={{ left: '50%' }}>Stop</span>
            <span style={{ left: '75%' }}>Suspend</span>
          </div>
        </div>
        <p className='hypnos-now' aria-live='polite'>
          <b>{text[0]}.</b> {text[1]}
        </p>
      </div>
    </div>
  );
}
