import * as THREE from 'three';
import type { EnemyKind, Style } from '@hearthgate/shared/config/tuning';
import { tuning } from '@hearthgate/shared/config/tuning';
import { weakTo } from '@hearthgate/shared/sim/roles';

/**
 * The style an add is weak to, drawn over it (menus 8; the menus note's lost tellings: "Iron shrugs off
 * blades, Silver wards the hand: shoot it" shown, not said): a staff over the armoured (the Gravehand's
 * Iron Ring, the Mason's Mortar Guard, the Pot-lid Crew), a bow over the warded (the Silver Ring, the
 * Chanters, the Nest Slinger). None while the weakness rule is off, or with `look.weaknessIcons` off.
 */
export function weaknessIconFor(kind: EnemyKind): Style | undefined {
  if (!tuning.bosses.addWeakness || !tuning.look.weaknessIcons) return undefined;
  return weakTo(kind);
}

/** The icon's size over the add, and how far above its health bar, in metres. */
export const WEAKNESS_ICON_SIZE = 0.6;
export const WEAKNESS_ICON_LIFT = 0.55;

const textures = new Map<Style, THREE.Texture>();

/** A style's icon on a dark disc with a gold rim, drawn once a style and shared by every add. */
export function weaknessIconTexture(style: Style): THREE.Texture {
  let t = textures.get(style);
  if (t) return t;
  // The figure checks build enemies in Node, where there is no canvas: a blank texture stands in.
  if (typeof document === 'undefined') return new THREE.Texture();
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(12, 8, 20, 0.8)';
  g.strokeStyle = '#d8b25a';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(32, 32, 29, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.lineCap = g.lineJoin = 'round';
  if (style === 'staff') {
    // A staff aslant with a glowing orb at its head.
    g.strokeStyle = '#c99a62';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(20, 52);
    g.lineTo(40, 22);
    g.stroke();
    g.fillStyle = '#b05cff';
    g.beginPath();
    g.arc(43, 18, 8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#efe0ff';
    g.beginPath();
    g.arc(41, 16, 3, 0, Math.PI * 2);
    g.fill();
  } else if (style === 'bow') {
    // A bow drawn with an arrow on the string.
    g.strokeStyle = '#c99a62';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(14, 32, 22, -Math.PI / 2.6, Math.PI / 2.6);
    g.stroke();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    const tip = 22 * Math.sin(Math.PI / 2.6);
    const back = 14 + 22 * Math.cos(Math.PI / 2.6);
    g.beginPath();
    g.moveTo(back, 32 - tip);
    g.lineTo(back, 32 + tip);
    g.stroke();
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(back - 2, 32);
    g.lineTo(52, 32);
    g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(56, 32);
    g.lineTo(48, 26);
    g.lineTo(48, 38);
    g.closePath();
    g.fill();
  } else {
    // A sword point up.
    g.strokeStyle = '#e8e8f0';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(32, 12);
    g.lineTo(32, 42);
    g.stroke();
    g.strokeStyle = '#c99a62';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(22, 42);
    g.lineTo(42, 42);
    g.moveTo(32, 42);
    g.lineTo(32, 52);
    g.stroke();
  }
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  textures.set(style, t);
  return t;
}
