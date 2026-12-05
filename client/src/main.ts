import './style.css';
import './theme.css';
import { jumpById } from '@hearthgate/shared/game/jumps';
import { Game } from './game/Game';
import { showJumpList } from './ui/jumps';

const container = document.getElementById('app')!;
// ?jump alone, or an id not in the table, lists the jump points instead of starting a game (docs/jump-ins.md).
const jump = new URLSearchParams(location.search).get('jump');
if (jump !== null && !jumpById(jump)) showJumpList(container, jump || null);
else new Game(container).start();
