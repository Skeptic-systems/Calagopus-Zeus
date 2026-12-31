import { memo } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import CopyButton from './CopyButton.tsx';

const isWeb = (url?: string) => !!url && /^(https?:|mailto:)/i.test(url);

/** Pictures would tell their server who reads this chat, so only their text is shown. */
const components: Components = {
  a: ({ href, children }) =>
    isWeb(href) ? (
      <a href={href} target='_blank' rel='noopener noreferrer'>
        {children}
      </a>
    ) : (
      <span>{children}</span>
    ),
  img: ({ alt }) => <span>{alt}</span>,
  pre: ({ children, node }) => (
    <div className='za-code'>
      <pre>{children}</pre>
      <CopyButton text={textOf(node)} />
    </div>
  ),
  table: ({ children }) => (
    <div className='za-table'>
      <table>{children}</table>
    </div>
  ),
};

type Node = { type?: string; value?: string; children?: Node[] };
const textOf = (node: unknown): string => {
  const { value, children } = (node ?? {}) as Node;
  return value ?? children?.map(textOf).join('') ?? '';
};

export default memo(function Text({ children }: { children: string }) {
  return (
    <div className='za-text'>
      <Markdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </Markdown>
    </div>
  );
});
