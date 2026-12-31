'use client';

import { CheckIcon, CopyIcon } from '@phosphor-icons/react';
import { useState } from 'react';

const COMMAND = 'curl -fsSL https://raw.githubusercontent.com/Skeptic-systems/Calagopus-Zeus/main/install.sh | sudo bash';

export default function InstallCommand() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(COMMAND);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className='command'>
      <code>{COMMAND}</code>
      <button type='button' onClick={copy} aria-live='polite'>
        {copied ? <CheckIcon aria-hidden='true' /> : <CopyIcon aria-hidden='true' />}
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}
