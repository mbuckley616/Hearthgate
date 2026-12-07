import './style.css';
import './theme.css';
import { jumpById } from '@hearthgate/shared/game/jumps';
import { Game } from './game/Game';
import { showJumpList } from './ui/jumps';

const container = document.getElementById('app')!;
// With the host in the browser the save is the whole game (Solo first 5): ask the browser to keep it rather
// than clear it to make room. A refusal changes nothing; Settings' exported file is the backup.
void navigator.storage?.persist?.().catch(() => false);
// ?jump alone, or an id not in the table, lists the jump points instead of starting a game (docs/jump-ins.md).
const jump = new URLSearchParams(location.search).get('jump');
if (jump !== null && !jumpById(jump)) showJumpList(container, jump || null);
else new Game(container).start();
