import { JUMPS, type JumpPoint } from '@hearthgate/shared/game/jumps';

/*
 * Jump-ins (docs/jump-ins.md): the banner over a jump as it opens, the key that starts it again,
 * and the list `?jump` alone shows. The room itself is the server's, built from the id.
 */

const BUILD: string = import.meta.env.VITE_BUILD ?? 'dev';

/** The jump's name, the build and its question, at the top for six seconds of play; Backspace starts it again. */
export function showJumpBanner(jump: JumpPoint, playing: () => boolean): void {
  const el = document.createElement('div');
  el.className = 'jump-banner';
  el.setAttribute('role', 'status');
  const name = document.createElement('b');
  name.textContent = jump.name;
  const meta = document.createElement('span');
  meta.textContent = `jump: ${jump.id} · build ${BUILD} · Backspace restarts`;
  const q = document.createElement('span');
  q.textContent = jump.question;
  el.append(name, q, meta);
  document.body.append(el);
  // Six seconds of play, not of loading: a cold page can take most of that to reach the room.
  const fade = () => {
    if (!playing()) return void setTimeout(fade, 250);
    setTimeout(() => el.classList.add('gone'), 6000);
    setTimeout(() => el.remove(), 7000);
  };
  fade();
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Backspace' || e.repeat || isTyping()) return;
    e.preventDefault();
    restartJump();
  });
}

function isTyping(): boolean {
  const a = document.activeElement;
  return a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement || (a instanceof HTMLElement && a.isContentEditable);
}

/** A fresh room from the same id: the page again, with nothing kept (the leave-site guard is for real play). */
export function restartJump(): void {
  document.exitPointerLock?.();
  location.reload();
}

/** `?jump` with no id (or one not in the table): every jump point as a button, keys and a pad included. */
export function showJumpList(container: HTMLElement, unknown: string | null): void {
  const page = document.createElement('main');
  page.className = 'jump-list';
  const h = document.createElement('h1');
  h.textContent = 'Jump in';
  page.append(h);
  if (unknown) {
    const p = document.createElement('p');
    p.textContent = `No jump called "${unknown}". Pick one:`;
    page.append(p);
  }
  const links: HTMLAnchorElement[] = [];
  for (const j of JUMPS) {
    const a = document.createElement('a');
    a.href = `?jump=${encodeURIComponent(j.id)}`;
    const name = document.createElement('b');
    name.textContent = j.name;
    const id = document.createElement('span');
    id.textContent = j.id;
    a.append(name, id);
    links.push(a);
    page.append(a);
  }
  const foot = document.createElement('p');
  foot.textContent = `build ${BUILD} · arrows or the d-pad to choose, Enter or A to jump`;
  page.append(foot);
  container.replaceChildren(page);
  links[0]?.focus();
  const move = (d: number) => {
    const i = links.indexOf(document.activeElement as HTMLAnchorElement);
    links[(i + d + links.length) % links.length]?.focus();
  };
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      move(e.key === 'ArrowDown' ? 1 : -1);
    }
  });
  let held = '';
  const poll = () => {
    const pad = [...(navigator.getGamepads?.() ?? [])].find((p) => p);
    const now = pad ? (pad.buttons[12]?.pressed ? 'up' : pad.buttons[13]?.pressed ? 'down' : pad.buttons[0]?.pressed ? 'a' : '') : '';
    if (now !== held) {
      if (now === 'up' || now === 'down') move(now === 'down' ? 1 : -1);
      if (now === 'a') (document.activeElement as HTMLElement | null)?.click();
      held = now;
    }
    requestAnimationFrame(poll);
  };
  requestAnimationFrame(poll);
}
