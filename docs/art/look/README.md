# The look: cover and concept art

Michael's cover and concept art, made in ChatGPT and adopted as the game's target look on 2026-12-03 (`decisions.md`). They replace the October boards in `docs/art/concept/`. [The style guide](../style-guide.md) is written from them. Saved as WebP (quality 0.9) from his PNGs.

**They settle the look, not the content.** A name, class, number or feature in a picture is not a spec until it has a `Michael:` line in `decisions.md`.

## 00: Cover

[00-cover.webp](00-cover.webp). The game's face, and the title screen's picture.
- **Use:** the four heroes as the look of the four ways to fight: the knight (sword and shield, blue cape, white cross), the sorceress (staff, white hair, gold-and-white robe), the rogue (daggers, red hood), the elf ranger (bow, green cloak). Also the palette (violet night, ember, the blood moon), the castle on the crag, and the logo's lettering.
- **Ignore:** the worn box-art border; it belongs to the cover, not the game's screens.

## 01: Portal Keeper

[01-portal-keeper.webp](01-portal-keeper.webp). Sent on 28 Oct and built as Wren's menu (`decisions.md`, 28 Oct).
- **Use:** the keeper beside the panel in her own room; the dungeon list with a picture, a level range and an icon for each; the detail pane (a scene, a short description, potential rewards and key enemies as icons); the big Open Portal button; the random tab's choices as picture tiles.
- **Ignore:** the 50 dungeons and their names, the 1 to 20 floor slider and the theme list (the game has five story dungeons and its own dungeon types); the two tabs both titled Random Dungeon.

## 02: The Rusted Stag

[02-tavern-hire.webp](02-tavern-hire.webp). Sent on 28 Oct and built as Old Fenn's hire screen (`HireScreen`).
- **Use:** the companions standing in the tavern, each with a card under them: name, role in its own colour, one icon and the price; the prompts bottom right (`E` Hire Companion, `Esc` Back); the room itself (chandelier, banners, the hearth, a crowd at the tables).
- **Ignore:** the six classes as classes (Hearthgate's henchmen are kits of its fighting styles) and the prices.

## 03: Crypt fight

[03-crypt-fight.webp](03-crypt-fight.webp).
- **Use:** the camera behind the hero; the party fighting together in one hall; skeletons with shields and a crowd beyond a glowing portcullis; candles, banners, pillars into darkness; the HUD: four party portraits with health and magicka top left, a round map top right, the action bar bottom left.
- **Ignore:** the missing floor telegraphs (the game always shows them); the rogue's style, which the game does not have yet.

## 04: Village market

[04-village-market.webp](04-village-market.webp).
- **Use:** what the village grows into: a busy square at dusk, shop fronts with hanging signs (General Store, Tavern, Blacksmith, Fletcher, Alchemist), stalls and awnings, a fountain with a statue, villagers and a dog, walls with banners and a castle above; the same HUD as the fight.
- **Ignore:** the shop list as a building list (the village's buildings are in `villageSave.ts` and the design doc).

## The prompt to start from

Attach the cover and the crypt fight to the chat with it; an image model keeps a look far better from pictures than from words. Words like low-poly, chunky, cosy and whimsical pull it toward toy-like art, so they are left out.

> Concept art for Hearthgate, a dark-fantasy action RPG. Match the attached images exactly in style: detailed 16-bit-era pixel art with a CRT finish (faint scanlines, soft glow, slightly curved screen edges). Palette: deep violet night and violet shadows against warm orange firelight, candle gold and a blood-red moon; stone is violet-grey, never neutral grey. Characters are heroic adults with realistic proportions and expressive faces, never chibi, cute or cartoonish. The recurring party: a knight in steel plate with a blue cape bearing a white cross and a kite shield; a sorceress with long white curly hair, a gold-and-white robe and a staff topped with a burning orb; a rogue in a crimson hood and dark leather with daggers; an elf ranger with red hair, a green cloak and a longbow. Places are grand, full and lived in: gothic arches, candles on every ledge, banners, bones and skulls, ruins, castles on crags. Dark and adventurous, never gory. Camera: third person, just behind and above the hero's shoulder. When a game screen is shown, the HUD sits in the corners only: party portraits with red health, blue magicka and green stamina bars top left, a round minimap top right, an action bar of icon slots bottom left. Menus are near-black violet panels with thin gold rims and gold small-caps serif titles. 16:9. Wait for my scene descriptions.
