import { LocalHost, type PageToHost } from './LocalHost';

/*
 * The Web Worker a solo game's host runs in (Solo first 2): one LocalHost for the page that started
 * it. Cheats are a dev build's alone, here as on the server.
 */
const scope = self as unknown as { postMessage(m: unknown): void; onmessage: ((e: MessageEvent<PageToHost>) => void) | null };
const host = new LocalHost((m) => scope.postMessage(m), import.meta.env.DEV, undefined, import.meta.env.DEV ? (text) => console.log(`[host] ${text}`) : undefined);
scope.onmessage = (e) => host.onPage(e.data);
