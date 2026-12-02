import { isTauri } from '@tauri-apps/api/core';
import { BaseDirectory, exists, readTextFile, remove, writeTextFile } from '@tauri-apps/plugin-fs';
import type { GameState } from '../gameplay/types';
import { gameStateFromUnknown } from '../gameplay/reducer';

const SAVE_NAME = 'cold-boot-save.json';
const STORAGE_KEY = 'cold-boot-save-v1';

export async function loadSavedGame(): Promise<GameState | null> {
  let serialized: string | null = null;
  if (isTauri()) {
    if (await exists(SAVE_NAME, { baseDir: BaseDirectory.AppLocalData })) {
      serialized = await readTextFile(SAVE_NAME, { baseDir: BaseDirectory.AppLocalData });
    }
  } else {
    serialized = window.localStorage.getItem(STORAGE_KEY);
  }
  if (!serialized) return null;
  const parsed: unknown = JSON.parse(serialized);
  const state = gameStateFromUnknown(parsed);
  if (!state) throw new Error('The saved investigation is invalid or uses an incompatible schema.');
  return state;
}

export async function saveGame(state: GameState): Promise<void> {
  const serialized = JSON.stringify(state);
  if (isTauri()) {
    await writeTextFile(SAVE_NAME, serialized, { baseDir: BaseDirectory.AppLocalData });
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, serialized);
}

export async function clearSavedGame(): Promise<void> {
  if (isTauri()) {
    if (await exists(SAVE_NAME, { baseDir: BaseDirectory.AppLocalData })) {
      await remove(SAVE_NAME, { baseDir: BaseDirectory.AppLocalData });
    }
    return;
  }
  window.localStorage.removeItem(STORAGE_KEY);
}
