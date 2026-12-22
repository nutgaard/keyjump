import { describe, expect, it } from "vitest";
import { defaultSettings } from "../settings/settings";
import { handleKey, handleRenumber, initialState, type HintModeSettings, type KeyInput, type Mode, type Result } from "./state-machine";

type Press = string | Partial<KeyInput>;

const input = (press: Press): KeyInput =>
  typeof press === "string"
    ? { key: press }
    : { key: "", ...press };

/** Feeds keys in order and returns the result of the last key. */
function press(keys: Press[], hintCount: number, options?: HintModeSettings): Result {
  let state = initialState;
  let last: Result | undefined;
  for (const k of keys) {
    last = handleKey(state, input(k), hintCount, options);
    state = last.state;
  }
  return last!;
}

const active = (typed = "", mode: Mode = "normal") => ({ kind: "active", mode, typed });

describe("Hint mode state machine", () => {
  describe("entering and leaving", () => {
    it("enters Hint mode on the Activation key", () => {
      const result = press([","], 0);
      expect(result).toEqual({ state: active(), command: { type: "show-hints" }, handled: true });
    });

    it.each([
      { keys: [",", ","], name: "with nothing typed" },
      { keys: [",", "1", ","], name: "with a number typed" },
    ])("leaves Hint mode when the Activation key is pressed again $name", ({ keys }) => {
      const result = press(keys, 15);
      expect(result).toEqual({ state: initialState, command: { type: "exit" }, handled: true });
    });

    it("Escape clears the typed number first, showing all Hints again", () => {
      const result = press([",", "1", "Escape"], 15);
      expect(result).toEqual({ state: active(), command: { type: "filter", typed: "" }, handled: true });
    });

    it("Escape with nothing typed leaves Hint mode", () => {
      expect(press([",", "Escape"], 15)).toEqual({ state: initialState, command: { type: "exit" }, handled: true });
    });

    it("Escape twice after typing a number leaves Hint mode", () => {
      expect(press([",", "1", "Escape", "Escape"], 15)).toEqual({
        state: initialState,
        command: { type: "exit" },
        handled: true,
      });
    });

    it.each(["Escape", "1", "Enter", "a"])("passes %s through to the page while inactive", (key) => {
      expect(press([key], 15)).toEqual({ state: initialState, handled: false });
    });
  });

  describe("automatic picking", () => {
    it.each([
      { hintCount: 9, keys: ["1"], picks: 1 },
      { hintCount: 9, keys: ["9"], picks: 9 },
      { hintCount: 12, keys: ["1"], picks: undefined },
      { hintCount: 12, keys: ["2"], picks: 2 },
      { hintCount: 12, keys: ["1", "0"], picks: 10 },
      { hintCount: 12, keys: ["1", "2"], picks: 12 },
      { hintCount: 15, keys: ["1"], picks: undefined },
      { hintCount: 15, keys: ["1", "2"], picks: 12 },
      { hintCount: 15, keys: ["2"], picks: 2 },
      { hintCount: 100, keys: ["1"], picks: undefined },
      { hintCount: 100, keys: ["1", "0"], picks: undefined },
      { hintCount: 100, keys: ["1", "0", "0"], picks: 100 },
      { hintCount: 100, keys: ["1", "2"], picks: 12 },
      { hintCount: 100, keys: ["9", "9"], picks: 99 },
    ])("with $hintCount Hints, typing $keys picks $picks", ({ hintCount, keys, picks }) => {
      const result = press([",", ...keys], hintCount);
      if (picks === undefined) {
        expect(result).toEqual({
          state: active(keys.join("")),
          command: { type: "filter", typed: keys.join("") },
          handled: true,
        });
      } else {
        expect(result).toEqual({ state: initialState, command: { type: "pick", hint: picks, newTab: false }, handled: true });
      }
    });

    it("Enter picks the typed number when it could still grow", () => {
      expect(press([",", "1", "Enter"], 15)).toEqual({
        state: initialState,
        command: { type: "pick", hint: 1, newTab: false },
        handled: true,
      });
    });

    it("Enter with nothing typed does nothing", () => {
      expect(press([",", "Enter"], 15)).toEqual({ state: active(), handled: true });
    });
  });

  describe("ignored digits", () => {
    it.each([
      { hintCount: 15, keys: ["0"], typed: "", name: "a leading 0" },
      { hintCount: 100, keys: ["0"], typed: "", name: "a leading 0" },
      { hintCount: 15, keys: ["1", "9"], typed: "1", name: "a digit making the number exceed the Hint count" },
      { hintCount: 100, keys: ["1", "0", "1"], typed: "10", name: "a digit making the number exceed the Hint count" },
    ])("with $hintCount Hints, ignores $name (typing $keys)", ({ hintCount, keys, typed }) => {
      expect(press([",", ...keys], hintCount)).toEqual({ state: active(typed), handled: true });
    });

    it.each(["ctrlKey", "altKey", "metaKey"] as const)("ignores digits typed with %s held", (modifier) => {
      expect(press([",", { key: "1", [modifier]: true }], 15)).toEqual({ state: active(), handled: false });
    });
  });

  describe("modifiers on the Activation key", () => {
    it.each(["ctrlKey", "altKey", "metaKey", "shiftKey"] as const)(
      "does not activate with %s held by default",
      (modifier) => {
        expect(press([{ key: ",", [modifier]: true }], 15)).toEqual({ state: initialState, handled: false });
      },
    );

    it("does not leave Hint mode on the Activation key with a modifier held", () => {
      expect(press([",", { key: ",", ctrlKey: true }], 15)).toEqual({ state: active(), handled: false });
    });

    it("a custom Activation key with modifiers activates only with exactly those modifiers", () => {
      const options: HintModeSettings = { ...defaultSettings, activationKey: { key: "j", ctrlKey: true, shiftKey: true } };
      expect(press([{ key: "j", ctrlKey: true, shiftKey: true }], 15, options).command).toEqual({
        type: "show-hints",
      });
      expect(press([{ key: "j", ctrlKey: true }], 15, options).handled).toBe(false);
      expect(press([{ key: "j", ctrlKey: true, shiftKey: true, altKey: true }], 15, options).handled).toBe(false);
      expect(press([","], 15, options).handled).toBe(false);
    });

    it("a custom New-tab activation key activates the new-tab variant", () => {
      const options: HintModeSettings = { ...defaultSettings, newTabActivationKey: { key: "k", altKey: true } };
      expect(press([{ key: "k", altKey: true }], 15, options).state).toEqual(active("", "new-tab"));
      expect(press(["."], 15, options).handled).toBe(false);
    });

    it.each(["ctrlKey", "altKey", "metaKey", "shiftKey"] as const)(
      "the New-tab activation key does not activate with %s held by default",
      (modifier) => {
        expect(press([{ key: ".", [modifier]: true }], 15)).toEqual({ state: initialState, handled: false });
      },
    );
  });

  describe("with automatic picking off", () => {
    const options: HintModeSettings = { ...defaultSettings, autoPick: false };

    it.each([
      { hintCount: 9, keys: ["3"], typed: "3" },
      { hintCount: 15, keys: ["1", "2"], typed: "12" },
    ])("with $hintCount Hints, typing $keys only filters", ({ hintCount, keys, typed }) => {
      expect(press([",", ...keys], hintCount, options)).toEqual({
        state: active(typed),
        command: { type: "filter", typed },
        handled: true,
      });
    });

    it("Enter Picks the typed number", () => {
      expect(press([",", "3", "Enter"], 9, options)).toEqual({
        state: initialState,
        command: { type: "pick", hint: 3, newTab: false },
        handled: true,
      });
    });

    it("still ignores digits that match no Hint", () => {
      expect(press([",", "3", "1"], 9, options)).toEqual({ state: active("3"), handled: true });
    });
  });

  describe("auto-repeated keys", () => {
    it("an auto-repeated Activation key does not activate", () => {
      expect(press([{ key: ",", repeat: true }], 15)).toEqual({ state: initialState, handled: false });
    });

    it("holding the Activation key down keeps Hint mode active and keeps repeats from the page", () => {
      const result = press([",", { key: ",", repeat: true }, { key: ",", repeat: true }], 15);
      expect(result).toEqual({ state: active(), handled: true });
    });

    it.each(["1", "Escape", "Enter"])("an auto-repeated %s is ignored during Hint mode", (key) => {
      expect(press([",", "1", { key, repeat: true }], 15)).toEqual({ state: active("1"), handled: true });
    });
  });

  describe("typing in a typeable element", () => {
    it("the Activation key passes through to the page", () => {
      expect(press([{ key: ",", inTypeable: true }], 15)).toEqual({ state: initialState, handled: false });
    });

    it("the New-tab activation key passes through to the page", () => {
      expect(press([{ key: ".", inTypeable: true }], 15)).toEqual({ state: initialState, handled: false });
    });

    it("an auto-repeated New-tab activation key does not activate", () => {
      expect(press([{ key: ".", repeat: true }], 15)).toEqual({ state: initialState, handled: false });
    });

    it("the Activation key passes through even during Hint mode", () => {
      expect(press([",", { key: ",", inTypeable: true }], 15)).toEqual({ state: active(), handled: false });
    });
  });

  describe("other keys during Hint mode", () => {
    it("pass through to the page and keep Hint mode", () => {
      expect(press([",", "1", "a"], 15)).toEqual({ state: active("1"), handled: false });
    });
  });
});

describe("Hint mode state machine: the two Activation keys", () => {
  it("enters Hint mode in the new-tab variant on the New-tab activation key", () => {
    const result = handleKey(initialState, input("."), 0);
    expect(result.command).toEqual({ type: "show-hints" });
    expect(result.state).toEqual({ kind: "active", mode: "new-tab", typed: "" });
    expect(result.handled).toBe(true);
  });

  it("enters Hint mode in the normal variant on the Activation key", () => {
    expect(handleKey(initialState, input(","), 0).state).toEqual({ kind: "active", mode: "normal", typed: "" });
  });

  it.each([
    { keys: [",", "."], mode: "new-tab" },
    { keys: [".", ","], mode: "normal" },
    { keys: [",", ".", ","], mode: "normal" },
    { keys: [".", ",", "."], mode: "new-tab" },
  ])("pressing $keys switches to the $mode variant without leaving Hint mode", ({ keys, mode }) => {
    const result = press(keys, 15);
    expect(result.state).toEqual({ kind: "active", mode, typed: "" });
    expect(result.command).toBeUndefined();
    expect(result.handled).toBe(true);
  });

  it("keeps the typed number when switching variants", () => {
    const result = press([",", "1", "."], 15);
    expect(result.state).toEqual({ kind: "active", mode: "new-tab", typed: "1" });
  });

  it.each([[",", ","], [".", "."], [",", ".", "."], [".", ",", ","]])(
    "pressing %s %s leaves Hint mode with the same key that set the variant",
    (...keys) => {
      const result = press(keys, 15);
      expect(result.command).toEqual({ type: "exit" });
      expect(result.state).toEqual(initialState);
      expect(result.handled).toBe(true);
    },
  );

  it.each([
    { keys: [".", "3"], hintCount: 9, newTab: true },
    { keys: [",", "3"], hintCount: 9, newTab: false },
    { keys: [",", ".", "3"], hintCount: 9, newTab: true },
    { keys: [".", ",", "3"], hintCount: 9, newTab: false },
    { keys: [".", "1", "Enter"], hintCount: 15, newTab: true },
  ])("a Pick after $keys says whether to open links in a new tab ($newTab)", ({ keys, hintCount, newTab }) => {
    const result = press(keys, hintCount);
    expect(result.command).toEqual({ type: "pick", hint: Number(keys.filter((k) => /\d/.test(k)).join("")), newTab });
  });
});

describe("Hint mode state machine: renumbering", () => {
  /** Types `keys` with `before` Hints, then renumbers to `after` Hints. */
  function renumber(keys: string[], before: number, after: number): Result {
    return handleRenumber(press([",", ...keys], before).state, after);
  }

  it("keeps the typed number when it still matches a Hint and can still grow", () => {
    expect(renumber(["1"], 15, 30)).toEqual({ state: active("1"), command: { type: "filter", typed: "1" }, handled: true });
  });

  it("with nothing typed, shows all Hints", () => {
    expect(renumber([], 15, 4)).toEqual({ state: active(), command: { type: "filter", typed: "" }, handled: true });
  });

  it.each([
    { before: 45, after: 18, typed: "2", mode: "normal" as Mode, activationKey: "," },
    { before: 15, after: 9, typed: "1", mode: "normal" as Mode, activationKey: "," },
    { before: 15, after: 1, typed: "1", mode: "new-tab" as Mode, activationKey: "." },
  ])(
    "never Picks, even when the typed number can no longer grow ($before -> $after Hints, $mode)",
    ({ before, after, typed, mode, activationKey }) => {
      const state = press([activationKey, typed], before).state;
      expect(handleRenumber(state, after)).toEqual({ state: active(typed, mode), command: { type: "filter", typed }, handled: true });
    },
  );

  it("Enter after renumbering Picks the typed number", () => {
    const state = renumber(["2"], 45, 18).state;
    expect(handleKey(state, input("Enter"), 18)).toEqual({
      state: initialState,
      command: { type: "pick", hint: 2, newTab: false },
      handled: true,
    });
  });

  it("with automatic picking off, keeps the typed number even if it can no longer grow", () => {
    const options: HintModeSettings = { ...defaultSettings, autoPick: false };
    const state = press([",", "2"], 45, options).state;
    expect(handleRenumber(state, 18)).toEqual({ state: active("2"), command: { type: "filter", typed: "2" }, handled: true });
  });

  it.each([
    { keys: ["4"], before: 45, after: 3 },
    { keys: ["1", "2"], before: 150, after: 11 },
  ])("drops a typed number that no longer matches any Hint ($keys, $before -> $after Hints)", ({ keys, before, after }) => {
    expect(renumber(keys, before, after)).toEqual({ state: active(), command: { type: "filter", typed: "" }, handled: true });
  });

  it("does nothing while inactive", () => {
    expect(handleRenumber(initialState, 5)).toEqual({ state: initialState, handled: false });
  });
});

describe("Hint mode state machine: Enter never Picks a missing Hint", () => {
  it("ignores Enter when the typed number exceeds the Hint count", () => {
    const state = { kind: "active", mode: "normal", typed: "7" } as const;
    expect(handleKey(state, input("Enter"), 3)).toEqual({ state, handled: true });
  });
});

describe("Activation keys with modifiers", () => {
  const altJ: HintModeSettings = { ...defaultSettings, activationKey: { key: "j", altKey: true } };
  const enters = (event: Partial<KeyInput>, options: HintModeSettings) =>
    handleKey(initialState, { key: "", ...event }, 3, options).command?.type === "show-hints";

  it.each([
    { name: "Windows/Linux Alt+J", event: { key: "j", code: "KeyJ", altKey: true } },
    { name: "macOS Option+J", event: { key: "∆", code: "KeyJ", altKey: true } },
  ])("a recorded Alt+J matches $name", ({ event }) => {
    expect(enters(event, altJ)).toBe(true);
  });

  it.each([
    { name: "Ctrl+J", combo: { key: "j", ctrlKey: true }, event: { key: "j", code: "KeyJ", ctrlKey: true } },
    { name: "Command+J", combo: { key: "j", metaKey: true }, event: { key: "j", code: "KeyJ", metaKey: true } },
    { name: "Alt+1 on macOS", combo: { key: "1", altKey: true }, event: { key: "¡", code: "Digit1", altKey: true } },
    { name: "Ctrl+,", combo: { key: ",", ctrlKey: true }, event: { key: ",", code: "Comma", ctrlKey: true } },
  ])("a recorded $name matches", ({ combo, event }) => {
    expect(enters(event, { ...defaultSettings, activationKey: combo })).toBe(true);
  });

  it("a plain `,` matches the key that types a comma, whatever its code", () => {
    expect(enters({ key: ",", code: "Comma" }, defaultSettings)).toBe(true);
    expect(enters({ key: ",", code: "KeyM" }, defaultSettings)).toBe(true);
  });

  it("Alt+J does not match plain J or another letter with Alt", () => {
    expect(enters({ key: "j", code: "KeyJ" }, altJ)).toBe(false);
    expect(enters({ key: "j", code: "KeyK", altKey: true }, altJ)).toBe(false);
  });
});
