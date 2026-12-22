/** A key press as the state machine sees it. Structurally compatible with `KeyboardEvent`. */
export type KeyInput = {
  key: string;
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

export type Options = { activationKey: KeyCombo };

export const defaultOptions: Options = { activationKey: { key: "," } };

export type State = { kind: "inactive" } | { kind: "active"; typed: string };

export type Command =
  | { type: "show-hints" }
  | { type: "filter"; typed: string }
  | { type: "pick"; hint: number }
  | { type: "exit" };

export type Result = { state: State; command?: Command; handled: boolean };

export const initialState: State = { kind: "inactive" };

const MODIFIERS = ["ctrlKey", "altKey", "metaKey", "shiftKey"] as const;

function matchesCombo(input: KeyInput, combo: KeyCombo): boolean {
  return input.key === combo.key && MODIFIERS.every((m) => Boolean(input[m]) === Boolean(combo[m]));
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
  const isActivation = matchesCombo(input, options.activationKey) && !input.inTypeable;

  if (state.kind === "inactive") {
    if (!isActivation || input.repeat) return passThrough(state);
    return { state: { kind: "active", typed: "" }, command: { type: "show-hints" }, handled: true };
  }

  const isDigit = /^[0-9]$/.test(input.key) && !hasModifier(input);
  const isHandledKey = isActivation || isDigit || input.key === "Enter" || input.key === "Escape";
  if (!isHandledKey) return passThrough(state);
  if (input.repeat) return ignore(state);

  if (isActivation) return exit();

  if (isDigit) {
    const typed = state.typed + input.key;
    const typedNumber = Number(typed);
    // A number with no leading zero that is at most hintCount is itself a Hint's number;
    // anything else can only grow larger, so it matches no Hint.
    if (typed.startsWith("0") || typedNumber > hintCount) return ignore(state);
    if (hintCount < typedNumber * 10) {
      return { state: initialState, command: { type: "pick", hint: typedNumber }, handled: true };
    }
    return { state: { kind: "active", typed }, command: { type: "filter", typed }, handled: true };
  }

  if (input.key === "Enter") {
    if (state.typed === "") return ignore(state);
    return { state: initialState, command: { type: "pick", hint: Number(state.typed) }, handled: true };
  }

  // Escape: clear the typed number first, then leave.
  if (state.typed !== "") {
    return { state: { kind: "active", typed: "" }, command: { type: "filter", typed: "" }, handled: true };
  }
  return exit();
}
