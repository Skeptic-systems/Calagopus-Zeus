import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import Spinner from '@/elements/feedback/Spinner.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import Choice from '../../../../../../core/frontend/ui/Choice.tsx';
import translations from '../../translations.ts';
import { type DocumentName, getDocument, problem, queries, saveDocument } from '../api.ts';

const DOCUMENTS = [
  { value: 'agents', label: 'ai.documents.agents', text: 'ai.documents.agentsText' },
  { value: 'memory', label: 'ai.documents.memory', text: 'ai.documents.memoryText' },
  { value: 'users', label: 'ai.documents.users', text: 'ai.documents.usersText' },
] as const;

export default function DocumentsTab({ available, readOnly }: { available: boolean; readOnly: boolean }) {
  const z = translations.useTranslations();
  const [name, setName] = useState<DocumentName>('agents');
  // Kept for each text, so looking at another one loses nothing.
  const [drafts, setDrafts] = useState<Partial<Record<DocumentName, string>>>({});

  if (!available) return <p className='zx-hint'>{z.t('ai.admin.needsService', {})}</p>;
  const current = DOCUMENTS.find((entry) => entry.value === name) ?? DOCUMENTS[0];
  return (
    <section className='zx-card'>
      <div className='zx-card-head za-wrap'>
        <Choice
          label={z.t('ai.admin.tabInstructions', {})}
          value={name}
          options={DOCUMENTS.map(({ value, label }) => ({
            value,
            label: z.t(label, {}) + (drafts[value] === undefined ? '' : ' *'),
          }))}
          onChange={(value) => setName(value as DocumentName)}
        />
      </div>
      <div className='za-pad'>
        <p>{z.t(current.text, {})}</p>
        <Editor
          key={name}
          name={name}
          label={z.t(current.label, {})}
          readOnly={readOnly}
          draft={drafts[name]}
          setDraft={(draft) => setDrafts((before) => ({ ...before, [name]: draft }))}
        />
      </div>
    </section>
  );
}

interface EditorProps {
  name: DocumentName;
  label: string;
  readOnly: boolean;
  draft: string | undefined;
  setDraft: (draft: string | undefined) => void;
}

function Editor({ name, label, readOnly, draft, setDraft }: EditorProps) {
  const z = translations.useTranslations();
  const { language } = useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const { data, error } = useQuery({ queryKey: queries.document(name), queryFn: () => getDocument(name) });

  if (error) return <p className='za-error'>{problem(error)}</p>;
  if (!data) return <Spinner.Centered />;
  const dirty = draft !== undefined && draft !== data.text;

  const save = async () => {
    if (draft === undefined) return;
    setSaving(true);
    try {
      queryClient.setQueryData(queries.document(name), await saveDocument(name, draft));
      setDraft(undefined);
      addToast(z.t('ai.documents.saved', {}), 'success');
    } catch (err) {
      addToast(problem(err), 'error');
    } finally {
      setSaving(false);
    }
  };
  const load = async (version: string) => {
    try {
      setDraft((await getDocument(name, version)).text);
    } catch (err) {
      addToast(problem(err), 'error');
    }
  };

  return (
    <>
      <textarea
        className='zx-input zx-code za-document'
        spellCheck={false}
        aria-label={label}
        readOnly={readOnly}
        value={draft ?? data.text}
        onChange={(event) => setDraft(event.target.value === data.text ? undefined : event.target.value)}
      />
      <div className='za-bar'>
        <code>{data.path}</code>
        {data.history.length > 0 && (
          <select
            className='zx-input'
            value=''
            disabled={readOnly}
            aria-label={z.t('ai.documents.history', {})}
            onChange={(event) => void load(event.target.value)}
          >
            <option value=''>{z.t('ai.documents.history', {})}</option>
            {data.history.map((version) => (
              <option key={version} value={version}>
                {asDate(version, language)}
              </option>
            ))}
          </select>
        )}
        <div className='zx-actions'>
          <button type='button' className='zx-button' disabled={!dirty || saving} onClick={() => setDraft(undefined)}>
            {z.t('ai.admin.discard', {})}
          </button>
          <button
            type='button'
            className='zx-button zx-button-main'
            disabled={!dirty || saving || readOnly}
            onClick={() => void save()}
          >
            {z.t('ai.admin.save', {})}
          </button>
        </div>
      </div>
    </>
  );
}

/** `20261229-141500-ab12.md` is when the text was replaced, in the time of the host. */
function asDate(version: string, language: string) {
  const [, y, m, d, h, min] = /^(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)/.exec(version) ?? [];
  if (!y) return version;
  return new Date(+y, +m - 1, +d, +h, +min).toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' });
}
