import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useQueries, useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { NavLink } from 'react-router';
import Switch from '@/elements/input/Switch.tsx';
import Popover from '@/elements/overlays/Popover.tsx';
import { getRoles } from '../../../../../../core/frontend/roles.ts';
import Choice from '../../../../../../core/frontend/ui/Choice.tsx';
import translations from '../../translations.ts';
import {
  ACTIONS,
  type AiSettings,
  type Bridge,
  type ChatServer,
  getModels,
  getServers,
  type Mode,
  type Model,
  queries,
} from '../api.ts';
import { ServerSearch } from '../chat/ServerPicker.tsx';

interface SettingsTabProps {
  settings: AiSettings;
  bridge: Bridge | null;
  readOnly: boolean;
  change: (patch: Partial<AiSettings>) => void;
}

export default function SettingsTab({ settings, bridge, readOnly, change }: SettingsTabProps) {
  const z = translations.useTranslations();
  const { data: models } = useQuery({
    queryKey: queries.models,
    queryFn: getModels,
    enabled: !!bridge?.login.connected,
    staleTime: 300_000,
  });
  const { data: roles } = useQuery({ queryKey: ['zeus', 'ai', 'roles'], queryFn: getRoles, retry: false });
  const using = roles?.filter((role) => role.serverPermissions.some((name) => name === '*' || name === 'zeus-ai.use'));

  const modes = [
    { value: 'yolo', label: z.t('ai.mode.yolo', {}) },
    { value: 'permission', label: z.t('ai.mode.permission', {}) },
  ];
  const asks = settings.mode === 'permission' || Object.values(settings.roleModes).includes('permission');

  const toggle = (field: 'enabled' | 'webSearch' | 'images', label: string, text: ReactNode) => (
    <Row label={label} text={text}>
      <label className='zx-toggle'>
        <Switch
          checked={settings[field]}
          disabled={readOnly}
          aria-label={label}
          onChange={(event) => change({ [field]: event.currentTarget.checked })}
        />
        <span>{z.t(settings[field] ? 'look.on' : 'look.off', {})}</span>
      </label>
    </Row>
  );

  const number = (
    field: 'maxParallel' | 'maxPerUser' | 'dailyLimit' | 'runMinutes' | 'retentionDays',
    label: string,
    text: string,
    min: number,
    max: number,
  ) => (
    <Row label={label} text={text}>
      <input
        type='number'
        className='zx-input za-number'
        // Taken over when somebody is done typing, else the limits would change half a number.
        key={settings[field]}
        min={min}
        max={max}
        defaultValue={settings[field]}
        disabled={readOnly}
        aria-label={label}
        onBlur={(event) => {
          const value = Math.min(max, Math.max(min, Math.trunc(+event.target.value || 0)));
          event.target.value = `${value}`;
          change({ [field]: value });
        }}
      />
    </Row>
  );

  return (
    <div className='za-stack'>
      <Group title={z.t('ai.settings.access', {})}>
        {toggle('enabled', z.t('ai.settings.enabled', {}), z.t('ai.settings.enabledText', {}))}
        <Row
          label={z.t('ai.settings.roles', {})}
          text={
            <>
              {z.t('ai.settings.rolesText', {})}{' '}
              <NavLink to='/admin/roles' className='za-inline'>
                {z.t('ai.settings.rolesLink', {})}
              </NavLink>
            </>
          }
        >
          <p>{using?.length ? using.map((role) => role.name).join(', ') : z.t('ai.settings.rolesNone', {})}</p>
        </Row>
        <BlockedServers settings={settings} readOnly={readOnly} change={change} />
      </Group>

      <Group title={z.t('ai.settings.rights', {})}>
        <Row
          label={z.t('ai.settings.mode', {})}
          text={z.t(settings.mode === 'yolo' ? 'ai.mode.yoloText' : 'ai.mode.permissionText', {})}
        >
          <Choice
            label={z.t('ai.settings.mode', {})}
            value={settings.mode}
            disabled={readOnly}
            options={modes}
            onChange={(mode) => change({ mode: mode as Mode })}
          />
        </Row>
        {!!using?.length && (
          <Row label={z.t('ai.settings.roleModes', {})} text={z.t('ai.settings.roleModesText', {})}>
            {using.map((role) => (
              <label className='za-role' key={role.uuid}>
                <span>{role.name}</span>
                <select
                  className='zx-input'
                  disabled={readOnly}
                  value={settings.roleModes[role.uuid] ?? ''}
                  onChange={(event) => {
                    const { [role.uuid]: _, ...others } = settings.roleModes;
                    const mode = event.target.value as Mode | '';
                    change({ roleModes: mode ? { ...others, [role.uuid]: mode } : others });
                  }}
                >
                  <option value=''>{z.t('ai.mode.standard', {})}</option>
                  {modes.map((mode) => (
                    <option key={mode.value} value={mode.value}>
                      {mode.label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </Row>
        )}
        {asks && (
          <Row label={z.t('ai.settings.approvals', {})} text={z.t('ai.settings.approvalsText', {})}>
            <div className='za-checks'>
              {ACTIONS.map((action) => (
                <label key={action}>
                  <input
                    type='checkbox'
                    disabled={readOnly}
                    checked={settings.approvals.includes(action)}
                    onChange={(event) =>
                      change({
                        approvals: event.target.checked
                          ? [...settings.approvals, action].sort()
                          : settings.approvals.filter((other) => other !== action),
                      })
                    }
                  />
                  {z.t(`ai.actions.${action}`, {})}
                </label>
              ))}
            </div>
          </Row>
        )}
      </Group>

      <Group title={z.t('ai.settings.model', {})}>
        <ModelRow
          label={z.t('ai.settings.adminModel', {})}
          text={z.t('ai.settings.adminModelText', {})}
          models={models}
          model={settings.adminModel}
          effort={settings.adminEffort}
          readOnly={readOnly}
          onChange={(adminModel, adminEffort) => change({ adminModel, adminEffort })}
        />
        <ModelRow
          label={z.t('ai.settings.userModel', {})}
          text={z.t('ai.settings.userModelText', {})}
          models={models}
          model={settings.userModel}
          effort={settings.userEffort}
          readOnly={readOnly}
          onChange={(userModel, userEffort) => change({ userModel, userEffort })}
        />
        {toggle('webSearch', z.t('ai.settings.webSearch', {}), z.t('ai.settings.webSearchText', {}))}
        {toggle('images', z.t('ai.settings.images', {}), z.t('ai.settings.imagesText', {}))}
      </Group>

      <Group title={z.t('ai.settings.limits', {})}>
        {number('maxParallel', z.t('ai.settings.maxParallel', {}), z.t('ai.settings.maxParallelText', {}), 1, 20)}
        {number('maxPerUser', z.t('ai.settings.maxPerUser', {}), z.t('ai.settings.maxPerUserText', {}), 1, 10)}
        {number('dailyLimit', z.t('ai.settings.dailyLimit', {}), z.t('ai.settings.dailyLimitText', {}), 0, 10_000)}
        {number('runMinutes', z.t('ai.settings.runMinutes', {}), z.t('ai.settings.runMinutesText', {}), 1, 240)}
        {number('retentionDays', z.t('ai.settings.retention', {}), z.t('ai.settings.retentionText', {}), 0, 3650)}
        <Row label={z.t('ai.settings.panelUrl', {})} text={z.t('ai.settings.panelUrlText', {})}>
          <input
            type='url'
            className='zx-input'
            value={settings.panelUrl}
            disabled={readOnly}
            placeholder={bridge?.panelUrl ?? 'http://127.0.0.1:8000'}
            aria-label={z.t('ai.settings.panelUrl', {})}
            onChange={(event) => change({ panelUrl: event.target.value })}
          />
        </Row>
      </Group>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className='zx-card'>
      <div className='zx-card-head'>
        <h2>{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Row({ label, text, children }: { label: string; text: ReactNode; children: ReactNode }) {
  return (
    <div className='zx-row za-row'>
      <div>
        <h3>{label}</h3>
        <p>{text}</p>
      </div>
      <div className='zx-row-control'>{children}</div>
    </div>
  );
}

interface ModelRowProps {
  label: string;
  text: string;
  models: Model[] | undefined;
  model: string;
  effort: string;
  readOnly: boolean;
  onChange: (model: string, effort: string) => void;
}

function ModelRow({ label, text, models, model, effort, readOnly, onChange }: ModelRowProps) {
  const z = translations.useTranslations();
  const standard = models?.find((entry) => entry.default);
  const chosen = model ? models?.find((entry) => entry.id === model) : standard;
  // What is saved stays in the list, also when Codex does not know it (anymore).
  const efforts = [...new Set([...(chosen?.efforts ?? []), effort])].filter(Boolean);
  const known = !model || models?.some((entry) => entry.id === model);

  return (
    <Row label={label} text={chosen?.description || text}>
      <div className='za-model'>
        <select
          className='zx-input'
          value={model}
          disabled={readOnly}
          aria-label={label}
          onChange={(event) => {
            const next = models?.find((entry) => entry.id === event.target.value) ?? standard;
            onChange(event.target.value, next?.efforts.includes(effort) ? effort : '');
          }}
        >
          <option value=''>
            {standard ? z.t('ai.settings.autoModel', { name: standard.name }) : z.t('ai.settings.auto', {})}
          </option>
          {!known && <option value={model}>{model}</option>}
          {models?.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.name}
            </option>
          ))}
        </select>
        <select
          className='zx-input'
          value={effort}
          disabled={readOnly}
          aria-label={`${label}: ${z.t('ai.settings.effort', {})}`}
          onChange={(event) => onChange(model, event.target.value)}
        >
          <option value=''>
            {chosen?.defaultEffort
              ? z.t('ai.settings.autoEffort', { name: chosen.defaultEffort })
              : z.t('ai.settings.effort', {})}
          </option>
          {efforts.map((entry) => (
            <option key={entry} value={entry}>
              {entry}
            </option>
          ))}
        </select>
      </div>
    </Row>
  );
}

function BlockedServers({ settings, readOnly, change }: Omit<SettingsTabProps, 'bridge'>) {
  const z = translations.useTranslations();
  const [opened, setOpened] = useState(false);
  const blocked = settings.blockedServers;
  const names = useQueries({
    queries: blocked.map((uuid) => ({
      queryKey: ['zeus', 'ai', 'server', uuid],
      queryFn: async () => (await getServers(uuid)).servers.find((server) => server.uuid === uuid) ?? null,
      staleTime: Infinity,
    })),
  });

  const add = (server: ChatServer) => {
    setOpened(false);
    if (!blocked.includes(server.uuid)) change({ blockedServers: [...blocked, server.uuid].sort() });
  };

  return (
    <Row label={z.t('ai.settings.blocked', {})} text={z.t('ai.settings.blockedText', {})}>
      <div className='za-chips'>
        {blocked.map((uuid, at) => (
          <span key={uuid}>
            {names[at]?.data?.name ?? uuid.slice(0, 8)}
            <button
              type='button'
              disabled={readOnly}
              aria-label={z.t('ai.settings.unblock', {})}
              onClick={() => change({ blockedServers: blocked.filter((other) => other !== uuid) })}
            >
              <FontAwesomeIcon icon={faXmark} />
            </button>
          </span>
        ))}
        <Popover opened={opened} onChange={setOpened} position='bottom-start' shadow='md' trapFocus>
          <Popover.Target>
            <button type='button' className='zx-button' disabled={readOnly} onClick={() => setOpened(!opened)}>
              {z.t('ai.settings.block', {})}
            </button>
          </Popover.Target>
          <Popover.Dropdown p={0}>
            <ServerSearch onPick={add} />
          </Popover.Dropdown>
        </Popover>
      </div>
    </Row>
  );
}
