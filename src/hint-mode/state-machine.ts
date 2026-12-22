export type KeyInput = { key: string };

/** The Hint mode variant: in "new-tab", picked links open in a new tab. */
export type Mode = "normal" | "new-tab";

export type State = { kind: "inactive" } | { kind: "active"; mode: Mode; typed: string };

export type Command =
  | { type: "show-hints" }
  | { type: "filter"; typed: string }
  | { type: "pick"; hint: number; newTab: boolean }
  | { type: "exit" };

export type Result = { state: State; command?: Command; handled: boolean };

export const initialState: State = { kind: "inactive" };

const ACTIVATION_KEYS: Record<string, Mode> = { ",": "normal", ".": "new-tab" };

export function handleKey(state: State, input: KeyInput, hintCount: number): Result {
  const activationMode = ACTIVATION_KEYS[input.key];
  if (activationMode && state.kind === "inactive") {
    return { state: { kind: "active", mode: activationMode, typed: "" }, command: { type: "show-hints" }, handled: true };
  }
  if (activationMode && state.kind === "active") {
    // The key of the current variant leaves Hint mode; the other key switches variant.
    if (activationMode === state.mode) return { state: initialState, command: { type: "exit" }, handled: true };
    return { state: { ...state, mode: activationMode }, handled: true };
  }
  if (state.kind === "active" && /^[0-9]$/.test(input.key)) {
    const typed = state.typed + input.key;
    const typedNumber = Number(typed);
    // A number with no leading zero that is at most hintCount is itself a Hint's number;
    // anything else can only grow larger, so it matches no Hint.
    if (typed.startsWith("0") || typedNumber > hintCount) {
      return { state, handled: true };
    }
    if (hintCount < typedNumber * 10) {
      return { state: initialState, command: pick(state, typedNumber), handled: true };
    }
    return { state: { ...state, typed }, command: { type: "filter", typed }, handled: true };
  }
  if (state.kind === "active" && input.key === "Enter" && state.typed !== "") {
    return { state: initialState, command: pick(state, Number(state.typed)), handled: true };
  }
  if (state.kind === "active" && input.key === "Escape") {
    return { state: initialState, command: { type: "exit" }, handled: true };
  }
  return { state, handled: false };
}

function pick(state: State & { kind: "active" }, hint: number): Command {
  return { type: "pick", hint, newTab: state.mode === "new-tab" };
}
