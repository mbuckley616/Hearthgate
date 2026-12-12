import type { LevelDef } from './arena';
import { village, type VillageDef } from './village';

/**
 * Mossford (towns 5, `docs/towns.md` "Whether a town starts ruined"): town two, reached by the road
 * from Hearthwick's south gate. Every town has the same core, so its square keeps Hearthwick's frame
 * (the palisade's size, the shrine to the north with the ring before it, the gate-warden by the south
 * gate, where the road's gatehouse lets a party in) and differs in what stands round it: the General
 * Store to the south-east, the Alchemist (the town's own building, a ruin with its keeper outside until
 * its first build) to the west, a strongbox by the shrine that opens Marta's one stash, and no Tavern
 * or Storehouse, which stay Hearthwick's. Forest and marsh: more trees inside the palisade, the well a
 * mossy one. The insides lie far off the square as Hearthwick's do, at the same places, so a keeper's
 * set shot and the camera's snap through a door need nothing new.
 */
const mossfordDef: VillageDef = {
  buildings: [
    { id: 'shrine', name: 'Portal Shrine', minX: -5, maxX: 5, minZ: -22, maxZ: -15, height: 5.5, door: { x: 0, z: -15, facingYawDeg: 0 } },
    { id: 'store', name: 'General Store', minX: 10, maxX: 17, minZ: 6, maxZ: 13, height: 4, door: { x: 10, z: 9.5, facingYawDeg: -90 } },
    { id: 'alchemist', name: 'Alchemist', minX: -18, maxX: -10, minZ: -10, maxZ: -2, height: 4.4, door: { x: -10, z: -6, facingYawDeg: 90 } },
  ],
  villagers: [
    { id: 'keeper', name: 'Keeper Sedge', x: 0, z: -80.9, facingYawDeg: 0, look: 'staff', building: 'shrine', line: 'The moss remembers every ring that burned here. Stand in it together.' },
    { id: 'storekeeper', name: 'Bryn', x: 80, z: -2.9, facingYawDeg: 0, look: 'sword', building: 'store', line: 'Not much on the shelves yet. The road keeps the carts away.' },
    { id: 'alchemist', name: 'Mother Tansy', x: -80, z: -0.9, facingYawDeg: 0, look: 'staff', building: 'alchemist', line: 'Bring me timber and stone and I will brew you something worth the walk.' },
    { id: 'gatewarden', name: 'Gate-warden Rook', x: 3.4, z: 20.4, facingYawDeg: 180, look: 'bow', gate: true, line: 'The road back to Hearthwick is clear, for now.' },
  ],
  portal: { x: 0, z: -10.5, radius: 2.4 },
  strongbox: { x: 8, z: -16.5, yawDeg: 0 },
  interiors: [
    {
      building: 'shrine',
      minX: -7,
      maxX: 7,
      minZ: -86,
      maxZ: -74,
      doorX: 0,
      doorWidth: 1.8,
      furniture: [
        // Hearthwick's pieces by name: the view dresses a shrine's and a store's inside by these ids.
        { id: 'wren-table', minX: -1.3, maxX: 1.3, minZ: -80.45, maxZ: -79.55, height: 0.9 },
        { id: 'shelf-w', minX: -7, maxX: -6.2, minZ: -84.5, maxZ: -77.5, height: 2.6 },
        { id: 'shelf-e', minX: 6.2, maxX: 7, minZ: -84.5, maxZ: -77.5, height: 2.6 },
      ],
    },
    {
      // Bryn's shop, far east: Aldous's counter, shelf, rack and barrels, as the view dresses a store.
      building: 'store',
      minX: 74,
      maxX: 86,
      minZ: -6,
      maxZ: 4,
      doorX: 80,
      doorWidth: 1.8,
      furniture: [
        { id: 'counter', minX: 77, maxX: 83, minZ: -2.45, maxZ: -1.55, height: 1 },
        { id: 'shelf-n', minX: 75, maxX: 85, minZ: -6, maxZ: -5.3, height: 2.8 },
        { id: 'rack-e', minX: 85.3, maxX: 86, minZ: -3.5, maxZ: 1.5, height: 2.2 },
        { id: 'barrels-w', minX: 74, maxX: 75.6, minZ: -1.5, maxZ: 2, height: 1.1 },
      ],
    },
    {
      // Mother Tansy's still-room, far west: her bench, shelves of jars on both walls, the cauldron.
      building: 'alchemist',
      minX: -88,
      maxX: -72,
      minZ: -6,
      maxZ: 6,
      doorX: -80,
      doorWidth: 2,
      furniture: [
        { id: 'bench', minX: -81.3, maxX: -78.7, minZ: -0.45, maxZ: 0.45, height: 0.9 },
        { id: 'jars-w', minX: -88, maxX: -87, minZ: -5, maxZ: 4, height: 2.8 },
        { id: 'jars-e', minX: -73, maxX: -72, minZ: -5, maxZ: 4, height: 2.8 },
        { id: 'cauldron', minX: -81, maxX: -79, minZ: -5.8, maxZ: -3.8, height: 1.1 },
      ],
    },
  ],
  doors: [
    // The shrine's, as Hearthwick's: the wide front's reach along its planks.
    { x: 0, z: -14.5, radius: 0.8, halfWidth: 0.6, toX: 0, toZ: -75.8, toYawDeg: 180 },
    { x: 0, z: -74.6, radius: 0.8, toX: 0, toZ: -13.3, toYawDeg: 0 },
    // The store's door faces the square to the west, the Alchemist's to the east.
    { x: 9.5, z: 9.5, radius: 0.8, toX: 80, toZ: 2.2, toYawDeg: 180 },
    { x: 80, z: 3.4, radius: 0.8, toX: 8.3, toZ: 9.5, toYawDeg: -90 },
    { x: -9.5, z: -6, radius: 0.8, toX: -80, toZ: 4.2, toYawDeg: 180 },
    { x: -80, z: 5.4, radius: 0.8, toX: -8.3, toZ: -6, toYawDeg: 90 },
  ],
  well: { x: 0, z: 2, radius: 1.1 },
  // Forest and marsh: the trees come in over the palisade, kept off the paths to the doors and the gate.
  trees: [
    { x: 17, z: -15, radius: 0.55 },
    { x: 19.5, z: -6, radius: 0.5 },
    { x: 14, z: -20, radius: 0.5 },
    { x: -19.5, z: 4, radius: 0.55 },
    { x: -15, z: 12, radius: 0.5 },
    { x: -20, z: 17, radius: 0.5 },
    { x: -9, z: 18, radius: 0.5 },
    { x: -19, z: -16, radius: 0.5 },
    { x: 19, z: 18, radius: 0.5 },
  ],
};

export const mossford: LevelDef = { ...village, village: mossfordDef };
