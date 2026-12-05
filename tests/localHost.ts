import { LocalHost, type HostClock, type HostToPage, type PageToHost } from "../client/src/host/LocalHost";
import type { HostPort } from "../client/src/net/WorkerLink";

/**
 * A solo game's host (client/src/host/LocalHost.ts) in this process, behind the same message
 * channel a Web Worker gives the page: every message cloned (structured clone, as postMessage does)
 * and delivered on a later turn, never inside the sender's call.
 */
export function localPort(opts: { cheats?: boolean; clock?: HostClock; log?: (text: string) => void } = {}): HostPort & { host: LocalHost; seen: HostToPage[] } {
  let toPage: ((m: HostToPage) => void) | null = null;
  const seen: HostToPage[] = [];
  const host = new LocalHost(
    (m) => {
      const copy = structuredClone(m);
      setTimeout(() => {
        seen.push(copy);
        toPage?.(copy);
      }, 0);
    },
    opts.cheats ?? false,
    opts.clock,
    opts.log,
  );
  return {
    host,
    seen,
    post: (m: PageToHost) => {
      const copy = structuredClone(m);
      setTimeout(() => host.onPage(copy), 0);
    },
    listen: (fn) => {
      toPage = fn;
    },
  };
}
