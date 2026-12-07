import type { HostToPage, LocalSeat, PageToHost } from '../host/LocalHost';
import type { HostLink, LinkEvent } from './ServerLink';

/** The two ends of a worker's message channel, as WorkerLink uses them (a Worker, or a test's in-process pair). */
export interface HostPort {
  post(m: PageToHost): void;
  listen(fn: (m: HostToPage) => void): void;
  /** The host died (an error in the worker). */
  onFailure?(fn: (reason: string) => void): void;
}

/** A Web Worker running client/src/host/worker.ts. */
export function workerPort(): HostPort {
  const worker = new Worker(new URL('../host/worker.ts', import.meta.url), { type: 'module' });
  return {
    post: (m) => worker.postMessage(m),
    listen: (fn) => worker.addEventListener('message', (e: MessageEvent<HostToPage>) => fn(e.data)),
    onFailure: (fn) => worker.addEventListener('error', (e) => fn(e.message || 'the game stopped')),
  };
}

/**
 * ServerLink's events over postMessage (Solo first 2): a solo game's host in this browser's worker
 * (LocalHost). Joining by code is the server's; a worker's rooms have no friends to let in, so
 * Invite moves the game to the server (Solo first 3: ClientSession.moveTo).
 */
export class WorkerLink implements HostLink {
  readonly local = true;
  private handlers: ((ev: LinkEvent) => void)[] = [];
  private joined = false;
  private failed = false;
  private readonly port: HostPort;

  constructor(port?: HostPort) {
    this.port = port ?? workerPort();
    this.port.listen((m) => this.onHost(m));
    this.port.onFailure?.((reason) => {
      this.failed = true;
      this.joined = false;
      this.emit({ t: 'error', reason: `The game stopped (${reason})` });
    });
  }

  onEvent(fn: (ev: LinkEvent) => void): void {
    this.handlers.push(fn);
  }

  get open(): boolean {
    return this.joined && !this.failed;
  }

  async join(code: string | null, create: 'village' | 'dungeon' | 'floor' = 'village', options: Record<string, unknown> = {}): Promise<void> {
    if (code) {
      this.emit({ t: 'error', reason: 'No game with that code, or it is full' });
      return;
    }
    this.post({ t: 'create', kind: create, options });
  }

  async handoff(reservation: unknown): Promise<void> {
    this.joined = false;
    this.post({ t: 'seat', seat: reservation as LocalSeat });
  }

  /** The room closed under us: a village of our own, at once (no server to wait for). */
  async home(): Promise<void> {
    this.joined = false;
    this.post({ t: 'create', kind: 'village', options: {} });
  }

  send(d: unknown): void {
    if (this.open) this.post({ t: 'msg', d });
  }

  pause(on: boolean): void {
    this.post({ t: 'pause', on });
  }

  /** Solo first 3: the next ring opens on the server (the player invited during a run), or stays here. */
  awayNext(on: boolean): void {
    this.post({ t: 'away', on });
  }

  close(): void {
    this.joined = false;
    this.post({ t: 'leave' });
  }

  private post(m: PageToHost): void {
    if (!this.failed) this.port.post(m);
  }

  private onHost(m: HostToPage): void {
    // The old room's messages still in the channel after a hand-off are not the next room's: the host
    // posts in order, so everything between leaving and `joined` is the room we left (ServerLink drops
    // them by room the same way).
    if (m.t === 'msg' && !this.joined) return;
    if (m.t === 'joined') this.joined = true;
    else if (m.t === 'closed') this.joined = false;
    this.emit(m);
  }

  private emit(ev: LinkEvent): void {
    for (const h of this.handlers) h(ev);
  }
}
