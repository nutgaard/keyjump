import { comboKey } from "../hint-mode/combo-key";

/** A key plus the exact modifier state it must be pressed with. Missing modifiers mean "not held". */
export type KeyCombo = {
  key: string;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
};

type KeyEventLike = Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "altKey" | "metaKey" | "shiftKey">;

/** Keys that cannot be an Activation key: Tab (it moves focus), lone modifiers, and keys with no character. */
const UNRECORDABLE = new Set([
  "Tab",
  "Shift",
  "Control",
  "Alt",
  "Meta",
  "AltGraph",
  "CapsLock",
  "Fn",
  "FnLock",
  "Hyper",
  "Super",
  "OS",
  "Dead",
  "Unidentified",
  "Process",
]);

/** The combination a key press records as an Activation key, or undefined if that key is not recordable. */
export function comboFromKeyEvent(event: KeyEventLike): KeyCombo | undefined {
  const key = comboKey(event);
  if (UNRECORDABLE.has(key)) return undefined;
  const combo: KeyCombo = { key };
  if (event.ctrlKey) combo.ctrlKey = true;
  if (event.altKey) combo.altKey = true;
  if (event.shiftKey) combo.shiftKey = true;
  if (event.metaKey) combo.metaKey = true;
  return combo;
}

export type Platform = "mac" | "windows" | "other";

const MODIFIER_NAMES: Record<Platform, Record<"ctrlKey" | "altKey" | "shiftKey" | "metaKey", string>> = {
  mac: { ctrlKey: "Control", altKey: "Option", shiftKey: "Shift", metaKey: "Command" },
  windows: { ctrlKey: "Ctrl", altKey: "Alt", shiftKey: "Shift", metaKey: "Windows" },
  other: { ctrlKey: "Ctrl", altKey: "Alt", shiftKey: "Shift", metaKey: "Super" },
};

const ORDER = ["ctrlKey", "altKey", "shiftKey", "metaKey"] as const;

/** A combination as the user reads it, with the platform's modifier names, e.g. "Option + J" on macOS. */
export function formatCombo(combo: KeyCombo, platform: Platform): string {
  const names = MODIFIER_NAMES[platform];
  const parts = ORDER.filter((m) => combo[m]).map((m) => names[m]);
  // With Ctrl, Alt or Meta the key is a physical key, named like the keycap: "J", not "j".
  const keycap = combo.ctrlKey || combo.altKey || combo.metaKey ? combo.key.toUpperCase() : combo.key;
  parts.push(combo.key === " " ? "Space" : keycap);
  return parts.join(" + ");
}

/** The platform this browser runs on, for modifier names. */
export function currentPlatform(): Platform {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const name = (nav.userAgentData?.platform || navigator.platform || "").toLowerCase();
  if (name.startsWith("mac")) return "mac";
  if (name.startsWith("win")) return "windows";
  return "other";
}
