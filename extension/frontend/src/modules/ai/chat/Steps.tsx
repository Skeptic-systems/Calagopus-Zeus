import { faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import type { Item } from '../api.ts';
import translations from '../../../translations.ts';

export type StepItem = Exclude<Item, { type: 'agent_message' | 'approval' | 'tool_call' }>;

type Translate = ReturnType<typeof translations.useTranslations>;

/** Tools of `host/panel_mcp.py` that have a text of their own. */
const TOOLS = [
  'list_servers',
  'server_status',
  'power',
  'send_command',
  'console_log',
  'list_files',
  'read_file',
  'write_file',
  'rename_file',
  'delete_files',
  'create_folder',
  'download_file',
  'decompress',
  'get_startup',
  'set_startup_variable',
  'list_backups',
  'create_backup',
  'list_allocations',
  'panel_api_docs',
  'panel_api',
] as const;
type Tool = (typeof TOOLS)[number];
const isTool = (name: string | undefined): name is Tool => TOOLS.includes(name as Tool);

/** Codex runs everything as `/bin/bash -lc "…"`, which says nothing to a reader. */
const command = (text = '') => {
  const inner = /^(?:\/\S+\/)?(?:ba|z)?sh -l?c (.*)$/s.exec(text)?.[1] ?? text;
  const quoted = /^(['"])(.*)\1$/s.exec(inner);
  return quoted ? quoted[2].replaceAll(`'"'"'`, "'").replaceAll(`'\\''`, "'") : inner;
};

interface Step {
  title: string;
  /** The part that differs between two steps of the same kind. */
  detail?: string;
  output?: string;
  failed?: boolean;
}

function describe(item: StepItem, z: Translate): Step {
  switch (item.type) {
    case 'command_execution':
      return {
        title: z.t('ai.steps.command', {}),
        detail: command(item.command),
        output: item.aggregated_output ?? undefined,
        failed: !!item.exit_code,
      };
    case 'mcp_tool_call': {
      const args = (item.arguments ?? {}) as Record<string, unknown>;
      const main = args.path ?? args.command ?? args.action ?? args.file ?? args.name ?? args.key ?? args.url;
      const output = item.result?.content?.map((part) => part.text ?? '').join('\n');
      return {
        title: isTool(item.tool) ? z.t(`ai.tools.${item.tool}`, {}) : (item.tool ?? ''),
        detail: typeof main === 'string' ? main : undefined,
        output: item.error?.message ?? output,
        failed: item.status === 'failed' || !!item.error,
      };
    }
    case 'file_change':
      return {
        title: z.t('ai.steps.files', {}),
        detail: item.changes?.map((change) => change.path).join(', '),
        failed: item.status === 'failed',
      };
    case 'web_search':
      return { title: z.t('ai.steps.search', {}), detail: item.query };
    case 'todo_list':
      return {
        title: z.t('ai.steps.plan', {}),
        output: item.items?.map((todo) => `${todo.completed ? '✓' : '·'} ${todo.text ?? ''}`).join('\n'),
      };
    case 'reasoning':
      return { title: z.t('ai.steps.thought', {}), output: item.text?.replaceAll('**', '') };
    case 'error':
      return { title: z.t('ai.steps.notice', {}), output: item.message };
  }
}

/** Everything between two answers as one line, which can be opened. */
export default function Steps({ steps, active }: { steps: StepItem[]; active: boolean }) {
  const z = translations.useTranslations();
  const [open, setOpen] = useState(false);
  const all = steps.map((item) => ({ id: item.id, ...describe(item, z) }));
  const last = all.at(-1);

  return (
    <div className='za-steps' data-active={active || undefined}>
      <button type='button' aria-expanded={open} onClick={() => setOpen(!open)}>
        {active ? (
          <i className='zx-diamond' aria-hidden='true' />
        ) : (
          <FontAwesomeIcon icon={faChevronRight} className='za-chevron' />
        )}
        {active && last ? (
          <span>
            {last.title} {last.detail && <code>{last.detail}</code>}
          </span>
        ) : (
          <span>{z.tItem('step', all.length)}</span>
        )}
      </button>
      {open && (
        <ol>
          {all.map((step) => (
            <li key={step.id} data-failed={step.failed || undefined}>
              <p>
                {step.title} {step.detail && <code>{step.detail}</code>}
              </p>
              {step.output?.trim() && <pre>{step.output.trim()}</pre>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
