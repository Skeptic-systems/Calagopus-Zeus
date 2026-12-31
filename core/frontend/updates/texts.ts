/** Part of every extension of Zeus. */
export const updates = {
  current: 'Zeus {version} is up to date.',
  unknown: 'Zeus {version} is installed. New versions could not be looked up.',
  available: 'Zeus {version} is available, {current} is installed.',
  install: 'Install update',
  patience: 'This takes a few minutes. The panel stays online and restarts by itself at the end.',
  failed: 'The update could not be installed. The old version is still running.',
  manual: 'Run this on the host to update:',
  step: {
    queued: 'The update starts in a moment.',
    downloading: 'The update is being downloaded.',
    building: 'The panel is being built with the update.',
    restarting: 'The panel restarts.',
  },
} as const;
