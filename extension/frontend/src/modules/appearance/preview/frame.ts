import {
  type Look,
  type PanelAppearance,
  setDraft,
  setPanelAppearance,
  useAppearanceStore,
} from '../../../core/look.ts';
import { setPanelPictures } from '../../../core/pictures.ts';

/**
 * The preview is the real panel in a frame, not a drawing of it. The page around it sends the
 * look that is being edited, and the frame answers with the part somebody clicked on.
 */
export interface PreviewMessage {
  type: 'zeus-look';
  look: Look;
  /** A personal hero picture that is not saved yet. */
  picture: string | null;
  /** Set by the admin page, which also changes what is not part of a look. */
  panel?: PanelAppearance;
  pictures?: Record<string, string>;
}

export type FrameMessage = { type: 'zeus-ready' } | { type: 'zeus-part'; part: string };

const PARAM = 'zeus-preview';

export const previewUrl = (path: string) => `${path}?${PARAM}`;

let preview = false;
export const isPreview = () => preview;

const tell = (message: FrameMessage) => window.parent.postMessage(message, window.location.origin);

export function startPreview() {
  preview = window.parent !== window && new URLSearchParams(window.location.search).has(PARAM);
  if (!preview) return;

  window.addEventListener('message', (event: MessageEvent<PreviewMessage>) => {
    if (event.origin !== window.location.origin || event.source !== window.parent) return;
    if (event.data?.type !== 'zeus-look') return;
    const { look, picture, panel, pictures } = event.data;
    if (panel) {
      if (pictures) setPanelPictures(panel.picturesVersion, pictures);
      setPanelAppearance(panel);
    }
    setDraft(look, picture);
  });

  // Nothing in the preview should start a server or leave the page.
  for (const type of ['click', 'auxclick', 'submit', 'contextmenu', 'dblclick'] as const) {
    window.addEventListener(
      type,
      (event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (type !== 'click' || !(event.target instanceof Element)) return;
        const part = event.target.closest('[data-zeus-part]')?.getAttribute('data-zeus-part');
        if (part) tell({ type: 'zeus-part', part });
      },
      { capture: true },
    );
  }
  // Keys would still reach a focused button or the console.
  window.addEventListener('keydown', (event) => event.key !== 'Tab' && event.preventDefault(), { capture: true });

  setDraft(null);
  tell({ type: 'zeus-ready' });
  // The page around the frame may listen later than the frame starts, so it is told until it answers.
  const timer = setInterval(() => {
    if (useAppearanceStore.getState().draft) clearInterval(timer);
    else tell({ type: 'zeus-ready' });
  }, 400);
}
