import { describe, expect, it } from "vitest";
import { handleKey, initialState, type KeyInput } from "./state-machine";

const key = (k: string): KeyInput => ({ key: k });

/** Feeds keys in order and returns the command (if any) produced by the last key. */
function press(keys: string[], hintCount: number) {
  let state = initialState;
  let last: ReturnType<typeof handleKey> | undefined;
  for (const k of keys) {
    last = handleKey(state, key(k), hintCount);
    state = last.state;
  }
  return last!;
}

describe("Hint mode state machine", () => {
  it("enters Hint mode on the Activation key", () => {
    const result = handleKey(initialState, key(","), 0);
    expect(result.command).toEqual({ type: "show-hints" });
    expect(result.handled).toBe(true);
  });

  it("narrows the Hints when the typed number could still grow into another Hint's number", () => {
    const result = press([",", "1"], 15);
    expect(result.command).toEqual({ type: "filter", typed: "1" });
    expect(result.handled).toBe(true);
  });

  it.each([
    { hintCount: 9, keys: ["1"], picks: 1 },
    { hintCount: 9, keys: ["7"], picks: 7 },
    { hintCount: 12, keys: ["2"], picks: 2 },
    { hintCount: 12, keys: ["1", "2"], picks: 12 },
    { hintCount: 15, keys: ["1", "2"], picks: 12 },
    { hintCount: 100, keys: ["1", "2"], picks: 12 },
    { hintCount: 100, keys: ["1", "0"], picks: undefined },
    { hintCount: 100, keys: ["9", "9"], picks: 99 },
  ])("with $hintCount Hints, typing $keys picks $picks", ({ hintCount, keys, picks }) => {
    const result = press([",", ...keys], hintCount);
    if (picks === undefined) {
      expect(result.command?.type).not.toBe("pick");
    } else {
      expect(result.command).toEqual({ type: "pick", hint: picks, newTab: false });
      expect(result.state).toEqual(initialState);
    }
  });

  it("picks the typed number on Enter when it could still grow", () => {
    const result = press([",", "1", "Enter"], 15);
    expect(result.command).toEqual({ type: "pick", hint: 1, newTab: false });
    expect(result.state).toEqual(initialState);
  });

  it("does not pick on Enter when nothing is typed", () => {
    const result = press([",", "Enter"], 15);
    expect(result.command).toBeUndefined();
    expect(result.state.kind).toBe("active");
  });

  it("leaves Hint mode on Escape", () => {
    const result = press([",", "1", "Escape"], 15);
    expect(result.command).toEqual({ type: "exit" });
    expect(result.state).toEqual(initialState);
    expect(result.handled).toBe(true);
  });

  it.each([
    { hintCount: 15, keys: ["1", "9"], typed: "1" },
    { hintCount: 15, keys: ["0"], typed: "" },
  ])("with $hintCount Hints, ignores the last of $keys because it matches no Hint", ({ hintCount, keys, typed }) => {
    const result = press([",", ...keys], hintCount);
    expect(result.command).toBeUndefined();
    expect(result.state).toEqual({ kind: "active", mode: "normal", typed });
  });
});

describe("Hint mode state machine: the two Activation keys", () => {
  it("enters Hint mode in the new-tab variant on the New-tab activation key", () => {
    const result = handleKey(initialState, key("."), 0);
    expect(result.command).toEqual({ type: "show-hints" });
    expect(result.state).toEqual({ kind: "active", mode: "new-tab", typed: "" });
    expect(result.handled).toBe(true);
  });

  it("enters Hint mode in the normal variant on the Activation key", () => {
    expect(handleKey(initialState, key(","), 0).state).toEqual({ kind: "active", mode: "normal", typed: "" });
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
