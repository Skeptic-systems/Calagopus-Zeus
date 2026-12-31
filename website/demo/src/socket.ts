import { decode, encode } from '@msgpack/msgpack';
import { machine } from './panel.ts';
import * as live from './servers.ts';
import { type Server, serverOf } from './servers.ts';

type Frame = { event: string; args: unknown[] };

/** Speaks like the node of a server, or like one of the live pages for admins. */
export class DemoSocket extends EventTarget {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  readonly CONNECTING = 0;
  readonly OPEN = 1;
  readonly CLOSING = 2;
  readonly CLOSED = 3;

  binaryType: BinaryType = 'blob';
  readyState = 0;
  readonly bufferedAmount = 0;
  readonly extensions = '';
  readonly protocol = '';
  readonly url: string;
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;

  private binary = false;
  private timer = 0;
  private readonly server?: Server;
  private readonly listener = (event: string, ...args: unknown[]) => this.tell(event, ...args);

  constructor(url: string | URL) {
    super();
    this.url = String(url);
    const { pathname } = new URL(this.url);
    if (pathname.startsWith('/demo/')) this.server = serverOf(pathname.split('/')[2]);
    window.setTimeout(() => {
      if (this.readyState !== 0) return;
      this.readyState = 1;
      this.onopen?.(new Event('open'));
      if (!this.server) this.watch(pathname);
    }, 60);
  }

  private give(data: unknown) {
    if (this.readyState === 1) this.onmessage?.(new MessageEvent('message', { data }));
  }

  private tell(event: string, ...args: unknown[]) {
    if (!this.binary) return this.give(JSON.stringify({ event, args }));
    const bytes = encode([event, args]);
    this.give(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  }

  private repeat(ms: number, job: () => void) {
    job();
    this.timer = window.setInterval(job, ms);
  }

  private watch(path: string) {
    if (path.endsWith('/system/stats/ws')) this.repeat(1000, () => this.give(JSON.stringify(machine(path, 'stats').stats)));
  }

  send(data: string | ArrayBufferLike | ArrayBufferView) {
    let frame: Frame;
    if (typeof data === 'string') frame = JSON.parse(data);
    else {
      const [event, args] = decode(data as ArrayBuffer) as [string, unknown[]];
      frame = { event, args };
    }
    // Answers never come before the panel is done with asking.
    window.setTimeout(() => this.hear(frame), 10);
  }

  private hear({ event, args }: Frame) {
    const { server } = this;
    if (event === 'ping') return this.tell('pong', ...args);
    if (!server) {
      if (event === 'send status') this.tell('status', 'running');
      return;
    }
    const first = String(args[0] ?? '');
    switch (event) {
      case 'auth':
        this.tell('auth success');
        this.tell('status', server.state);
        if (!server.listeners.has(this.listener)) {
          server.listeners.add(this.listener);
          this.repeat(1000, () => this.tell('stats', JSON.stringify(live.usage(server))));
        }
        return;
      case 'configure socket':
        this.binary = args[1] === 'msgpack' || args[1] === 'binary';
        return this.tell('socket configured', ...args);
      case 'send logs':
        for (const line of server.log) this.tell('console output', line);
        return;
      case 'send stats':
        return this.tell('stats', JSON.stringify(live.usage(server)));
      case 'send status':
        return this.tell('status', server.state);
      case 'send command':
        return live.command(server, first);
      case 'set state':
        return live.power(server, first);
    }
  }

  close(code = 1000, reason = '') {
    if (this.readyState === 3) return;
    this.readyState = 3;
    window.clearInterval(this.timer);
    this.server?.listeners.delete(this.listener);
    window.setTimeout(() => this.onclose?.(new CloseEvent('close', { code, reason, wasClean: true })), 0);
  }
}
