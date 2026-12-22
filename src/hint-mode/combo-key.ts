/** What `comboKey` reads from a key press. `code` may be missing (synthetic events); `key` is used then. */
export type KeyPress = {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
};

/** Physical keys whose name is the character they type on a US layout. */
const PUNCTUATION: Record<string, string> = {
  Comma: ",",
  Period: ".",
  Semicolon: ";",
  Quote: "'",
  Backquote: "`",
  Slash: "/",
  Backslash: "\\",
  BracketLeft: "[",
  BracketRight: "]",
  Minus: "-",
  Equal: "=",
  Space: " ",
};

/** Modifier keys pressed on their own, by their `key` name, so they stay unrecordable whatever is held. */
const MODIFIER_CODES: Record<string, string> = {
  ShiftLeft: "Shift",
  ShiftRight: "Shift",
  ControlLeft: "Control",
  ControlRight: "Control",
  AltLeft: "Alt",
  AltRight: "Alt",
  MetaLeft: "Meta",
  MetaRight: "Meta",
  OSLeft: "Meta",
  OSRight: "Meta",
};

/**
 * The key part of a combination, used both to record an Activation key and to match one (ADR-0002).
 * Without Ctrl, Alt or Meta it is `event.key`, the character typed, so `,` is "the key that types a comma"
 * on any layout. With one of them held it is the physical key from `event.code` (`KeyJ` → "j",
 * `Digit1` → "1"), because those modifiers change `event.key` per platform (macOS Option+J types "∆").
 */
export function comboKey(event: KeyPress): string {
  const modified = event.ctrlKey || event.altKey || event.metaKey;
  if (!modified || !event.code) return event.key;
  const code = event.code;
  const letterOrDigit = /^(?:Key([A-Z])|Digit([0-9]))$/.exec(code);
  if (letterOrDigit) return (letterOrDigit[1] ?? letterOrDigit[2] ?? "").toLowerCase();
  return PUNCTUATION[code] ?? MODIFIER_CODES[code] ?? code;
}

/**
 * Whether `key` is one `comboKey` can give with Ctrl, Alt or Meta held: a letter, digit, punctuation
 * character, or a named key such as "F5". Keys recorded by `event.key` with a modifier before ADR-0002
 * (macOS Option+J stored as "∆") are not, and would never match again.
 */
export function isModifiedComboKey(key: string): boolean {
  return /^[a-z0-9]$/.test(key) || Object.values(PUNCTUATION).includes(key) || /^[A-Z][A-Za-z0-9]+$/.test(key);
}
