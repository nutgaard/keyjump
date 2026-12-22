import { normaliseSite } from "../excluded-sites/matcher";
import { isModifiedComboKey } from "../hint-mode/combo-key";
import type { KeyCombo } from "@/src/hint-mode/state-machine";

/**
 * Bump when a stored field changes meaning. Adding a field needs no bump: `readSettings` fills in its
 * default for settings stored before it existed.
 */
export const SETTINGS_VERSION = 1;

/** Every setting, stored as one object under `SETTINGS_KEY` in `chrome.storage.sync`. */
export type Settings = {
  version: number;
  activationKey: KeyCombo;
  newTabActivationKey: KeyCombo;
  /** Pick as soon as the typed number cannot grow into another Hint's number; off means Enter is always needed. */
  autoPick: boolean;
  /** Whether a link opened by the New-tab activation key becomes the active tab. */
  newTabActive: boolean;
  /** Ignore the Activation keys while typing in a text field, textarea or contenteditable. */
  ignoreWhileTyping: boolean;

  // Appearance
  /** Hint colours; Auto follows the system light or dark scheme. */
  theme: Theme;
  hintSize: HintSize;

  // Excluded sites
  /** Hostnames (normalised) where the Activation keys pass through to the page; each also covers its subdomains. */
  excludedSites: string[];
};

export const THEMES = ["auto", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];
export const HINT_SIZES = ["small", "medium", "large"] as const;
export type HintSize = (typeof HINT_SIZES)[number];

export const SETTINGS_KEY = "settings";

export const defaultSettings: Settings = {
  version: SETTINGS_VERSION,
  activationKey: { key: "," },
  newTabActivationKey: { key: "." },
  autoPick: true,
  newTabActive: true,
  ignoreWhileTyping: true,

  // Appearance
  theme: "auto",
  hintSize: "medium",

  // Excluded sites
  excludedSites: [],
};

type Field = Exclude<keyof Settings, "version">;

/** Each field's reader: returns the stored value cleaned up, or undefined if it is missing or malformed. */
const readers: { [F in Field]: (value: unknown) => Settings[F] | undefined } = {
  activationKey: readKeyCombo,
  newTabActivationKey: readKeyCombo,
  autoPick: readBoolean,
  newTabActive: readBoolean,
  ignoreWhileTyping: readBoolean,

  // Appearance
  theme: readOneOf(THEMES),
  hintSize: readOneOf(HINT_SIZES),

  // Excluded sites
  excludedSites: readSiteList,
};

/** Reads whatever is stored (any version, or nothing) into complete, current settings. Never throws. */
export function readSettings(stored: unknown): Settings {
  const source = isRecord(stored) ? stored : {};
  const settings: Settings = { ...defaultSettings };
  for (const field of Object.keys(readers) as Field[]) {
    const value = readers[field](source[field]);
    if (value !== undefined) (settings as Record<Field, unknown>)[field] = value;
  }
  return settings;
}

const MODIFIERS = ["ctrlKey", "altKey", "metaKey", "shiftKey"] as const;

function readKeyCombo(value: unknown): KeyCombo | undefined {
  if (!isRecord(value) || typeof value.key !== "string" || value.key === "") return undefined;
  const combo: KeyCombo = { key: value.key };
  for (const modifier of MODIFIERS) if (value[modifier] === true) combo[modifier] = true;
  // Recorded with Ctrl, Alt or Meta by the character typed (before ADR-0002): it can never match again.
  if ((combo.ctrlKey || combo.altKey || combo.metaKey) && !isModifiedComboKey(combo.key)) return undefined;
  return combo;
}

function readBoolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function readOneOf<T extends string>(choices: readonly T[]): (value: unknown) => T | undefined {
  return (value) => (choices as readonly unknown[]).includes(value) ? (value as T) : undefined;
}

function readSiteList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const sites = value.flatMap((entry) => (typeof entry === "string" ? (normaliseSite(entry) ?? []) : []));
  return [...new Set(sites)];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
