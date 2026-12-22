import { readSettings, SETTINGS_KEY, SETTINGS_VERSION, type Settings } from "./settings";

/** The current settings from `chrome.storage.sync`, with defaults filled in. */
export async function loadSettings(): Promise<Settings> {
  const stored = await browser.storage.sync.get(SETTINGS_KEY);
  return readSettings(stored[SETTINGS_KEY]);
}

/** Changes some settings, keeping the rest, and stores them at the current version. */
export async function saveSettings(changes: Partial<Omit<Settings, "version">>): Promise<Settings> {
  const settings: Settings = { ...(await loadSettings()), ...changes, version: SETTINGS_VERSION };
  await browser.storage.sync.set({ [SETTINGS_KEY]: settings });
  return settings;
}

/**
 * Calls `onChange` with the current settings now and whenever they change, including changes synced
 * from other machines. Returns a function that stops watching.
 */
export function watchSettings(onChange: (settings: Settings) => void): () => void {
  let changedBeforeLoad = false;
  const listener = (changes: Record<string, { newValue?: unknown }>, area: string) => {
    if (area !== "sync" || !(SETTINGS_KEY in changes)) return;
    changedBeforeLoad = true;
    onChange(readSettings(changes[SETTINGS_KEY].newValue));
  };
  browser.storage.onChanged.addListener(listener);
  void loadSettings().then((settings) => {
    if (!changedBeforeLoad) onChange(settings);
  });
  return () => browser.storage.onChanged.removeListener(listener);
}
