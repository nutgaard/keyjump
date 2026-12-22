import { describe, expect, it } from "vitest";
import { comboFromKeyEvent, formatCombo } from "./key-combo";

describe("comboFromKeyEvent", () => {
  it("records the key with exactly the modifiers held", () => {
    expect(comboFromKeyEvent({ key: "j", altKey: true, ctrlKey: false, metaKey: false, shiftKey: false })).toEqual({
      key: "j",
      altKey: true,
    });
    expect(comboFromKeyEvent({ key: ";", altKey: false, ctrlKey: false, metaKey: false, shiftKey: false })).toEqual({
      key: ";",
    });
  });

  it.each(["Tab", "Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock", "Dead", "Unidentified"])(
    "does not record %s",
    (key) => {
      expect(comboFromKeyEvent({ key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false })).toBeUndefined();
    },
  );
});

describe("formatCombo", () => {
  it("shows a plain key as itself", () => {
    expect(formatCombo({ key: "," }, "mac")).toBe(",");
  });

  it("uses macOS modifier names on macOS", () => {
    expect(formatCombo({ key: "j", ctrlKey: true, altKey: true, shiftKey: true, metaKey: true }, "mac")).toBe(
      "Control + Option + Shift + Command + j",
    );
  });

  it("uses Windows modifier names on Windows", () => {
    expect(formatCombo({ key: "j", ctrlKey: true, altKey: true, metaKey: true }, "windows")).toBe("Ctrl + Alt + Windows + j");
  });

  it("uses Linux modifier names elsewhere", () => {
    expect(formatCombo({ key: "j", altKey: true, metaKey: true }, "other")).toBe("Alt + Super + j");
  });

  it("names the space key", () => {
    expect(formatCombo({ key: " " }, "mac")).toBe("Space");
  });
});
