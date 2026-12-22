import { describe, expect, it } from "vitest";
import { defaultSettings, readSettings, SETTINGS_VERSION } from "./settings";

describe("readSettings", () => {
  it("fills in every default when nothing is stored", () => {
    expect(readSettings(undefined)).toEqual({
      version: SETTINGS_VERSION,
      activationKey: { key: "," },
      newTabActivationKey: { key: "." },
      autoPick: true,
      newTabActive: true,
      ignoreWhileTyping: true,
      theme: "auto",
      hintSize: "medium",
    });
    expect(readSettings(undefined)).toEqual(defaultSettings);
  });

  it("keeps stored values", () => {
    const stored = {
      version: SETTINGS_VERSION,
      activationKey: { key: "j", altKey: true },
      newTabActivationKey: { key: "k", ctrlKey: true, shiftKey: true },
      autoPick: false,
      newTabActive: false,
      ignoreWhileTyping: false,
      theme: "dark",
      hintSize: "large",
    };
    expect(readSettings(stored)).toEqual(stored);
  });

  it("reads settings from an older version, filling in values it did not have", () => {
    const olderVersion = { version: 0, activationKey: { key: ";" }, autoPick: false };
    expect(readSettings(olderVersion)).toEqual({
      ...defaultSettings,
      activationKey: { key: ";" },
      autoPick: false,
    });
  });

  it("reads settings stored without any version", () => {
    expect(readSettings({ newTabActive: false })).toEqual({ ...defaultSettings, newTabActive: false });
  });

  it("replaces malformed values with defaults and drops unknown ones", () => {
    const stored = {
      version: SETTINGS_VERSION,
      activationKey: { key: 5 },
      newTabActivationKey: "x",
      autoPick: "yes",
      newTabActive: null,
      theme: "purple",
      hintSize: 3,
      somethingElse: 42,
    };
    expect(readSettings(stored)).toEqual(defaultSettings);
  });

  it.each([null, "settings", 3, []])("does not throw on a stored value of %j", (stored) => {
    expect(readSettings(stored)).toEqual(defaultSettings);
  });

  it("keeps only the modifiers that are held", () => {
    const stored = { activationKey: { key: "j", altKey: true, ctrlKey: false, extra: 1 } };
    expect(readSettings(stored).activationKey).toEqual({ key: "j", altKey: true });
  });
});
