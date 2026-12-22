export type KeyInput = { key: string };

export type State = { kind: "inactive" } | { kind: "active"; typed: string };

export type Command =
  | { type: "show-hints" }
  | { type: "filter"; typed: string }
  | { type: "pick"; hint: number }
  | { type: "exit" };

export type Result = { state: State; command?: Command; handled: boolean };

export const initialState: State = { kind: "inactive" };

export function handleKey(state: State, input: KeyInput, hintCount: number): Result {
  if (state.kind === "inactive" && input.key === ",") {
    return { state: { kind: "active", typed: "" }, command: { type: "show-hints" }, handled: true };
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
      return { state: initialState, command: { type: "pick", hint: typedNumber }, handled: true };
    }
    return { state: { kind: "active", typed }, command: { type: "filter", typed }, handled: true };
  }
  if (state.kind === "active" && input.key === "Enter" && state.typed !== "") {
    return { state: initialState, command: { type: "pick", hint: Number(state.typed) }, handled: true };
  }
  if (state.kind === "active" && input.key === "Escape") {
    return { state: initialState, command: { type: "exit" }, handled: true };
  }
  return { state, handled: false };
}
