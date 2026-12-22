import { describe, expect, it } from "vitest";
import { comboFromKeyEvent, formatCombo } from "./key-combo";

describe("comboFromKeyEvent", () => {
  it("records the key with exactly the modifiers held", () => {
    expect(comboFromKeyEvent({ key: "j", code: "KeyJ", altKey: true, ctrlKey: false, metaKey: false, shiftKey: false })).toEqual({
      key: "j",
      altKey: true,
    });
    expect(comboFromKeyEvent({ key: ";", code: "Semicolon", altKey: false, ctrlKey: false, metaKey: false, shiftKey: false })).toEqual({
      key: ";",
    });
  });

  it.each(["Tab", "Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock", "Dead", "Unidentified"])(
    "does not record %s",
    (key) => {
      expect(comboFromKeyEvent({ key, code: "", altKey: false, ctrlKey: false, metaKey: false, shiftKey: false })).toBeUndefined();
    },
  );
});

describe("formatCombo", () => {
  it("shows a plain key as itself", () => {
    expect(formatCombo({ key: "," }, "mac")).toBe(",");
  });

  it("uses macOS modifier names on macOS", () => {
    expect(formatCombo({ key: "j", ctrlKey: true, altKey: true, shiftKey: true, metaKey: true }, "mac")).toBe(
      "Control + Option + Shift + Command + J",
    );
  });

  it("uses Windows modifier names on Windows", () => {
    expect(formatCombo({ key: "j", ctrlKey: true, altKey: true, metaKey: true }, "windows")).toBe("Ctrl + Alt + Windows + J");
  });

  it("uses Linux modifier names elsewhere", () => {
    expect(formatCombo({ key: "j", altKey: true, metaKey: true }, "other")).toBe("Alt + Super + J");
  });

  it("names the space key", () => {
    expect(formatCombo({ key: " " }, "mac")).toBe("Space");
  });
});

describe("recording with Ctrl, Alt or Command held", () => {
  const event = (e: Partial<KeyboardEvent>) => ({
    key: "",
    code: "",
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    shiftKey: false,
    ...e,
  });

  it.each([
    { name: "macOS Option+J", e: { key: "∆", code: "KeyJ", altKey: true }, combo: { key: "j", altKey: true } },
    { name: "Alt+J", e: { key: "j", code: "KeyJ", altKey: true }, combo: { key: "j", altKey: true } },
    { name: "Ctrl+J", e: { key: "j", code: "KeyJ", ctrlKey: true }, combo: { key: "j", ctrlKey: true } },
    { name: "Command+J", e: { key: "j", code: "KeyJ", metaKey: true }, combo: { key: "j", metaKey: true } },
    { name: "Ctrl+Shift+J", e: { key: "J", code: "KeyJ", ctrlKey: true, shiftKey: true }, combo: { key: "j", ctrlKey: true, shiftKey: true } },
    { name: "macOS Option+1", e: { key: "¡", code: "Digit1", altKey: true }, combo: { key: "1", altKey: true } },
    { name: "macOS Option+E (a dead key)", e: { key: "Dead", code: "KeyE", altKey: true }, combo: { key: "e", altKey: true } },
    { name: "Ctrl+,", e: { key: ",", code: "Comma", ctrlKey: true }, combo: { key: ",", ctrlKey: true } },
    { name: "Alt+F5", e: { key: "F5", code: "F5", altKey: true }, combo: { key: "F5", altKey: true } },
  ])("records $name by the physical key", ({ e, combo }) => {
    expect(comboFromKeyEvent(event(e))).toEqual(combo);
  });

  it("records a plain key by the character it types", () => {
    expect(comboFromKeyEvent(event({ key: ",", code: "KeyM" }))).toEqual({ key: "," });
  });

  it.each([
    { key: "Alt", code: "AltLeft", altKey: true },
    { key: "Control", code: "ControlRight", ctrlKey: true },
    { key: "Meta", code: "MetaLeft", metaKey: true },
    { key: "Shift", code: "ShiftLeft", shiftKey: true, altKey: true },
    { key: "Tab", code: "Tab", ctrlKey: true },
  ])("does not record a lone modifier or Tab: %j", (e) => {
    expect(comboFromKeyEvent(event(e))).toBeUndefined();
  });

  it.each([
    { combo: { key: "j", altKey: true }, platform: "mac", text: "Option + J" },
    { combo: { key: "j", metaKey: true }, platform: "mac", text: "Command + J" },
    { combo: { key: "j", altKey: true }, platform: "windows", text: "Alt + J" },
    { combo: { key: "j", ctrlKey: true }, platform: "other", text: "Ctrl + J" },
  ] as const)("shows $text on $platform", ({ combo, platform, text }) => {
    expect(formatCombo(combo, platform)).toBe(text);
  });
});
