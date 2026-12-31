/** Runs before the panel: from here on every request it makes is answered inside of the browser. */
import { decode } from '@msgpack/msgpack';
import { type Json, load } from './data.ts';
import { handle, prepare, textOf } from './panel.ts';
import { DemoSocket } from './socket.ts';
import { Refusal } from './zeus.ts';

const real = window.fetch.bind(window);
const BASE = '/demo';
const ready = load(document.querySelector<HTMLMetaElement>('meta[name="demo-data"]')!.content, real).then(prepare);

const json = (value: Json, status = 200) =>
  new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });

async function read(request: Request): Promise<Json> {
  if (request.method === 'GET' || request.method === 'HEAD') return undefined;
  const type = request.headers.get('content-type') ?? '';
  if (type.includes('application/msgpack')) {
    const bytes = await request.clone().arrayBuffer();
    return bytes.byteLength > 0 ? decode(bytes) : {};
  }
  const text = await request.clone().text();
  try {
    return JSON.parse(text);
  } catch {
    return text || {};
  }
}

async function reply(request: Request, url: URL): Promise<Response> {
  await ready;
  if (url.origin !== window.location.origin) {
    return json({ architecture: 'amd64', cpu_count: 32, kernel_version: '6.12.9', os: 'linux', version: '1.3.0' });
  }
  const upload = url.pathname.startsWith('/api/demo/upload/');
  const body = upload ? undefined : await read(request);
  // A real panel is not faster than this either, and without it nothing on the page can react.
  await new Promise((done) => setTimeout(done, 25 + Math.random() * 50));
  try {
    const value = await handle(request.method, url, body, upload ? await request.formData().catch(() => null) : null);
    const text = textOf(value);
    if (text !== undefined) return new Response(text, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (value === undefined) {
      console.warn('The demo has no answer for', request.method, url.pathname);
      return json({ errors: ['This part is not in the demo.'] }, 404);
    }
    return value instanceof Blob ? new Response(value) : json(value);
  } catch (error) {
    if (error instanceof Refusal) return json({ errors: [error.message] }, error.status);
    console.error('The demo failed at', request.method, url.pathname, error);
    return json({ errors: ['This part of the demo failed.'] }, 500);
  }
}

window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const address = new URL(input instanceof Request ? input.url : String(input), window.location.origin);
  const own = address.origin === window.location.origin;
  if (own && address.pathname.startsWith('/translations/')) return real(BASE + address.pathname, { signal: init?.signal });
  if (own ? !address.pathname.startsWith('/api/') : !address.hostname.endsWith('example.com')) return real(input, init);
  const request = new Request(input, init);
  const answer = await reply(request, address);
  if (request.signal.aborted) throw new DOMException('Aborted', 'AbortError');
  return answer;
};
window.WebSocket = DemoSocket as unknown as typeof WebSocket;
// Without it axios uses fetch, so there is only one way out.
Reflect.deleteProperty(window, 'XMLHttpRequest');

/** Back to the website, unless the demo is already a part of it. */
if (window.parent === window) {
  const link = document.createElement('a');
  link.className = 'demo-back';
  link.href = '/';
  link.textContent = 'Demo, back to the website';
  addEventListener('DOMContentLoaded', () => document.body.append(link));
  if (document.readyState !== 'loading') document.body?.append(link);
}
