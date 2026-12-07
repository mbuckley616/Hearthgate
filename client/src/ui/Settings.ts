import { tuning, tuningDefaults } from '@hearthgate/shared/config/tuning';
import { exportSave, HERO_KEY, importSave, readSaveFile, saveFileName, type SaveFile } from '../game/saveFile';

const STORAGE_KEY = 'combat-slice.settings.v1';

/** Player preferences. Defaults come from tuning.ts; choices override those tuning values on this machine. */
export interface SettingsData {
  master: number;
  music: number;
  sfx: number;
  sensitivity: number;
  pixelSize: number;
  retro: boolean;
  scanlines: number;
  shake: number;
  /** Text size (menus 3): every menu and the HUD drawn at 1, 1.25 or 1.5 times. */
  textSize: number;
}

function defaults(): SettingsData {
  const t = tuningDefaults;
  return {
    master: t.audio.masterVolume,
    music: t.audio.musicVolume,
    sfx: t.hitFeel.sfxVolume,
    sensitivity: t.camera.mouseSensitivity,
    pixelSize: t.look.pixelSize,
    retro: t.look.crt && t.look.retro,
    scanlines: t.look.scanlines,
    shake: t.hitFeel.screenShake,
    textSize: 1,
  };
}

interface Row {
  key: keyof SettingsData;
  label: string;
  min?: number;
  max?: number;
  step?: number;
  /** How the value reads next to the slider. */
  show?: (v: number) => string;
}

const ROWS: Row[] = [
  { key: 'master', label: 'Master volume', min: 0, max: 1, step: 0.05, show: (v) => `${Math.round(v * 100)}%` },
  { key: 'music', label: 'Music', min: 0, max: 1, step: 0.05, show: (v) => `${Math.round(v * 100)}%` },
  { key: 'sfx', label: 'Sound effects', min: 0, max: 1, step: 0.05, show: (v) => `${Math.round(v * 100)}%` },
  { key: 'sensitivity', label: 'Mouse sensitivity', min: 0.02, max: 0.4, step: 0.01, show: (v) => v.toFixed(2) },
  { key: 'textSize', label: 'Text size', min: 1, max: 1.5, step: 0.25, show: (v) => `${Math.round(v * 100)}%` },
  { key: 'shake', label: 'Screen shake', min: 0, max: 1.5, step: 0.05, show: (v) => `${Math.round(v * 100)}%` },
  { key: 'retro', label: 'Retro CRT look' },
  { key: 'pixelSize', label: 'Pixel size', min: 1, max: 5, step: 1, show: (v) => (v <= 1 ? 'off' : `${v}×`) },
  { key: 'scanlines', label: 'Scanlines', min: 0, max: 0.8, step: 0.02, show: (v) => `${Math.round(v * 100)}%` },
];

/**
 * The page's text and boxes at `scale` (1, 1.25 or 1.5): `zoom` on the body, which the canvas takes back
 * (`--text-scale` in style.css), so the menus and the HUD grow and the world does not. Any value is brought
 * to the nearest step, as an old or edited save could hold anything.
 */
export function applyTextSize(scale: number): void {
  const s = Math.min(1.5, Math.max(1, Math.round((Number(scale) || 1) * 4) / 4));
  document.documentElement.style.setProperty('--text-scale', String(s));
}

/** Settings: load and save in the browser, push them into tuning, and draw the panel. */
export class Settings {
  data: SettingsData;
  readonly panel = document.createElement('div');

  constructor() {
    this.data = Settings.load();
    this.apply();
    this.panel.className = 'settings-panel';
    this.panel.addEventListener('click', (e) => e.stopPropagation());
    this.render();
  }

  private static load(): SettingsData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return { ...defaults(), ...(raw ? (JSON.parse(raw) as Partial<SettingsData>) : {}) };
    } catch {
      return defaults();
    }
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Private windows: settings just won't stick.
    }
  }

  /** Write the choices into the live tuning object. */
  apply(): void {
    const d = this.data;
    tuning.audio.masterVolume = d.master;
    tuning.audio.musicVolume = d.music;
    tuning.hitFeel.sfxVolume = d.sfx;
    tuning.camera.mouseSensitivity = d.sensitivity;
    tuning.hitFeel.screenShake = d.shake;
    tuning.look.crt = d.retro;
    tuning.look.retro = d.retro;
    tuning.look.pixelSize = d.retro ? d.pixelSize : 1;
    tuning.look.scanlines = d.scanlines;
    applyTextSize(d.textSize);
  }

  private render(): void {
    this.panel.innerHTML = '';
    for (const row of ROWS) {
      const line = document.createElement('label');
      line.className = 'settings-row';
      const name = document.createElement('span');
      name.textContent = row.label;
      line.appendChild(name);
      const value = this.data[row.key];
      if (typeof value === 'boolean') {
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = value;
        box.addEventListener('change', () => this.set(row.key, box.checked));
        line.appendChild(box);
      } else {
        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = String(row.min);
        slider.max = String(row.max);
        slider.step = String(row.step);
        slider.value = String(value);
        const out = document.createElement('em');
        out.textContent = row.show ? row.show(value) : String(value);
        slider.addEventListener('input', () => {
          const v = Number(slider.value);
          out.textContent = row.show ? row.show(v) : String(v);
          this.set(row.key, v);
        });
        line.append(slider, out);
      }
      this.panel.appendChild(line);
    }
    const reset = document.createElement('button');
    reset.className = 'menu-btn small';
    reset.textContent = 'Reset to defaults';
    reset.addEventListener('click', () => {
      this.data = defaults();
      this.apply();
      this.save();
      this.render();
    });
    this.panel.appendChild(reset);
    this.panel.appendChild(this.saveRow());
  }

  /**
   * Your save (Solo first 5): export it as one file, or import one in its place after a confirm. Plain buttons,
   * so keys and a pad reach them as they reach the sliders; the import's confirm is two more buttons here,
   * not the browser's own dialog, which a pad cannot answer. An import reloads the page to load it.
   */
  private saveRow(): HTMLElement {
    const box = document.createElement('div');
    box.className = 'settings-save';
    const title = document.createElement('span');
    title.className = 'settings-save-title';
    title.textContent = 'Your save';
    const line = document.createElement('p');
    line.className = 'settings-save-line';
    line.textContent = 'Your hero, bag, village and stash live in this browser. Export a copy to keep or to move to another machine.';
    const btn = (text: string, act: () => void) => {
      const b = document.createElement('button');
      b.className = 'menu-btn small';
      b.textContent = text;
      b.addEventListener('click', act);
      return b;
    };
    const say = (text: string) => (line.textContent = text);
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = '.json,application/json';
    picker.hidden = true;
    const buttons = document.createElement('div');
    buttons.className = 'settings-save-buttons';
    const plain = () => buttons.replaceChildren(btn('Export save', exportFile), btn('Import save', () => picker.click()));
    const exportFile = () => {
      try {
        let name = '';
        try {
          name = String((JSON.parse(localStorage.getItem(HERO_KEY) ?? '{}') as { name?: unknown }).name ?? '');
        } catch {
          // An unreadable hero still exports; the file is named for no one.
        }
        const url = URL.createObjectURL(new Blob([exportSave(localStorage)], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = saveFileName(name, new Date());
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        say(`Saved ${a.download}.`);
      } catch {
        say('This browser would not hand over the save.');
      }
    };
    const confirm = (file: SaveFile) => {
      say('Replace the save in this browser with the one in the file? The hero and village here now are lost unless exported first.');
      const yes = btn('Replace my save', () => {
        try {
          importSave(localStorage, file);
          location.reload();
        } catch {
          say('This browser would not take the save.');
          plain();
        }
      });
      buttons.replaceChildren(yes, btn('Keep mine', () => {
        say('Nothing changed.');
        plain();
      }));
      yes.focus({ focusVisible: true } as FocusOptions);
    };
    picker.addEventListener('change', () => {
      const f = picker.files?.[0];
      picker.value = '';
      if (!f) return;
      void f.text().then((text) => {
        const read = readSaveFile(text);
        if (typeof read === 'string') say(read);
        else confirm(read);
      });
    });
    plain();
    box.append(title, line, buttons, picker);
    return box;
  }

  private set<K extends keyof SettingsData>(key: K, value: SettingsData[K]): void {
    this.data[key] = value;
    this.apply();
    this.save();
  }
}
