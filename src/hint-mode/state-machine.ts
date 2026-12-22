import type { KeyCombo } from "../settings/key-combo";
import { defaultSettings, type Settings } from "../settings/settings";
import { comboKey } from "./combo-key";

/** A key press as the state machine sees it. */
export type KeyInput = KeyCombo & {
  /** The physical key (`KeyboardEvent.code`); Activation keys with Ctrl, Alt or Meta are matched on it. */
  code?: string;
  /** True for auto-repeated keydowns while a key is held. */
  repeat?: boolean;
  /** True when focus is in a typeable element (text-like input, editable textarea, contenteditable). */
  inTypeable?: boolean;
};

/** A keydown as the state machine sees it, with whether focus is in a typeable element. */
export function toKeyInput(event: KeyboardEvent, inTypeable: boolean): KeyInput {
  const { key, code, ctrlKey, altKey, metaKey, shiftKey, repeat } = event;
  return { key, code, ctrlKey, altKey, metaKey, shiftKey, repeat, inTypeable };
}

/** The Hint mode variant: in "new-tab", entered with the New-tab activation key, picked links open in a new tab. */
export type Mode = "normal" | "new-tab";

/** The settings the state machine follows. */
export type HintModeSettings = Pick<Settings, "activationKey" | "newTabActivationKey" | "autoPick">;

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
function activationModeOf(input: KeyInput, settings: HintModeSettings): Mode | undefined {
  if (input.inTypeable) return undefined;
  if (matchesCombo(input, settings.activationKey)) return "normal";
  if (matchesCombo(input, settings.newTabActivationKey)) return "new-tab";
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
  settings: HintModeSettings = defaultSettings,
): Result {
  const activationMode = activationModeOf(input, settings);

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
    return applyTyped({ ...state, typed }, hintCount, settings);
  }

  if (input.key === "Enter") {
    if (state.typed === "" || Number(state.typed) > hintCount) return ignore(state);
    return { state: initialState, command: pick(state, Number(state.typed)), handled: true };
  }

  // Escape: clear the typed number first, then leave.
  if (state.typed !== "") {
    return { state: { ...state, typed: "" }, command: { type: "filter", typed: "" }, handled: true };
  }
  return exit();
}

/**
 * After the Targets are collected again (on scroll, resize or history navigation), re-applies the typed
 * number to the new Hint count as a filter, dropping it if it no longer matches a Hint. Never Picks.
 */
export function handleRenumber(state: State, hintCount: number): Result {
  if (state.kind === "inactive") return passThrough(state);
  // Renumbering is not a key press, so it never Picks: the page can scroll or resize on its own,
  // and a number typed before renumbering now points at a different Target. It only re-filters,
  // dropping the typed number if no Hint matches it any more.
  const next = Number(state.typed) > hintCount ? { ...state, typed: "" } : state;
  return { state: next, command: { type: "filter", typed: next.typed }, handled: true };
}

/** Picks the typed number if automatic picking is on and it cannot grow into another Hint's number; otherwise filters by it. */
function applyTyped(state: State & { kind: "active" }, hintCount: number, settings: HintModeSettings): Result {
  const { typed } = state;
  if (typed !== "" && settings.autoPick && hintCount < Number(typed) * 10) {
    return { state: initialState, command: pick(state, Number(typed)), handled: true };
  }
  return { state, command: { type: "filter", typed }, handled: true };
}

function pick(state: State & { kind: "active" }, hint: number): Command {
  return { type: "pick", hint, newTab: state.mode === "new-tab" };
}
