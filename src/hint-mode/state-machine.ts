import { comboKey } from "./combo-key";

/** A key press as the state machine sees it. Structurally compatible with `KeyboardEvent`. */
export type KeyInput = {
  key: string;
  /** The physical key (`KeyboardEvent.code`); Activation keys with Ctrl, Alt or Meta are matched on it. */
  code?: string;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  /** True for auto-repeated keydowns while a key is held. */
  repeat?: boolean;
  /** True when focus is in a typeable element (text-like input, editable textarea, contenteditable). */
  inTypeable?: boolean;
};

/** A key plus the exact modifier state it must be pressed with. Missing modifiers mean "not held". */
export type KeyCombo = {
  key: string;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
};

/** The Hint mode variant: in "new-tab", picked links open in a new tab. */
export type Mode = "normal" | "new-tab";

export type Options = {
  activationKey: KeyCombo;
  newTabActivationKey: KeyCombo;
  /** Pick as soon as the typed number cannot grow into another Hint's number. Off: only Enter Picks. */
  autoPick: boolean;
};

export const defaultOptions: Options = {
  activationKey: { key: "," },
  newTabActivationKey: { key: "." },
  autoPick: true,
};

export type State = { kind: "inactive" } | { kind: "active"; mode: Mode; typed: string };

export type Command =
  | { type: "show-hints" }
  | { type: "filter"; typed: string }
  | { type: "pick"; hint: number; newTab: boolean }
  | { type: "exit" };

export type Result = { state: State; command?: Command; handled: boolean };

export const initialState: State = { kind: "inactive" };

const MODIFIERS = ["ctrlKey", "altKey", "metaKey", "shiftKey"] as const;

function matchesCombo(input: KeyInput, combo: KeyCombo): boolean {
  return comboKey(input) === combo.key && MODIFIERS.every((m) => Boolean(input[m]) === Boolean(combo[m]));
}

/** The variant whose Activation key this input is, if any. Activation keys are ignored while typing. */
function activationModeOf(input: KeyInput, options: Options): Mode | undefined {
  if (input.inTypeable) return undefined;
  if (matchesCombo(input, options.activationKey)) return "normal";
  if (matchesCombo(input, options.newTabActivationKey)) return "new-tab";
  return undefined;
}

const hasModifier = (input: KeyInput) => Boolean(input.ctrlKey || input.altKey || input.metaKey);

const passThrough = (state: State): Result => ({ state, handled: false });
const ignore = (state: State): Result => ({ state, handled: true });
const exit = (): Result => ({ state: initialState, command: { type: "exit" }, handled: true });

export function handleKey(
  state: State,
  input: KeyInput,
  hintCount: number,
  options: Options = defaultOptions,
): Result {
  const activationMode = activationModeOf(input, options);

  if (state.kind === "inactive") {
    if (!activationMode || input.repeat) return passThrough(state);
    return { state: { kind: "active", mode: activationMode, typed: "" }, command: { type: "show-hints" }, handled: true };
  }

  const isDigit = /^[0-9]$/.test(input.key) && !hasModifier(input);
  const isHandledKey = Boolean(activationMode) || isDigit || input.key === "Enter" || input.key === "Escape";
  if (!isHandledKey) return passThrough(state);
  if (input.repeat) return ignore(state);

  if (activationMode) {
    // The key of the current variant leaves Hint mode; the other key switches variant.
    if (activationMode === state.mode) return exit();
    return { state: { ...state, mode: activationMode }, handled: true };
  }

  if (isDigit) {
    const typed = state.typed + input.key;
    const typedNumber = Number(typed);
    // A number with no leading zero that is at most hintCount is itself a Hint's number;
    // anything else can only grow larger, so it matches no Hint.
    if (typed.startsWith("0") || typedNumber > hintCount) return ignore(state);
    if (options.autoPick && hintCount < typedNumber * 10) {
      return { state: initialState, command: pick(state, typedNumber), handled: true };
    }
    return { state: { ...state, typed }, command: { type: "filter", typed }, handled: true };
  }

  if (input.key === "Enter") {
    if (state.typed === "") return ignore(state);
    return { state: initialState, command: pick(state, Number(state.typed)), handled: true };
  }

  // Escape: clear the typed number first, then leave.
  if (state.typed !== "") {
    return { state: { ...state, typed: "" }, command: { type: "filter", typed: "" }, handled: true };
  }
  return exit();
}

function pick(state: State & { kind: "active" }, hint: number): Command {
  return { type: "pick", hint, newTab: state.mode === "new-tab" };
}
