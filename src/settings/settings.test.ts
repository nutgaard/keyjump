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
      excludedSites: [],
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
      excludedSites: ["docs.google.com", "figma.com"],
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
      excludedSites: "google.com",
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

  it("keeps only valid Excluded sites, normalised and without duplicates", () => {
    const stored = { excludedSites: ["Google.com", "https://figma.com/file", 7, "not a host", "google.com"] };
    expect(readSettings(stored).excludedSites).toEqual(["google.com", "figma.com"]);
  });

  it("keeps an old Alt+J recorded on Windows or Linux, which still matches on every platform", () => {
    const stored = { activationKey: { key: "j", altKey: true }, newTabActivationKey: { key: ",", ctrlKey: true } };
    expect(readSettings(stored).activationKey).toEqual({ key: "j", altKey: true });
    expect(readSettings(stored).newTabActivationKey).toEqual({ key: ",", ctrlKey: true });
  });

  it.each([
    { name: "macOS Option+J", combo: { key: "∆", altKey: true } },
    { name: "Ctrl+Shift+J", combo: { key: "J", ctrlKey: true, shiftKey: true } },
    { name: "Ctrl+Shift+1", combo: { key: "!", ctrlKey: true, shiftKey: true } },
  ])("replaces an old $name, recorded by the character it typed and now never matching, with the default", ({ combo }) => {
    expect(readSettings({ activationKey: combo, newTabActivationKey: combo })).toEqual(defaultSettings);
  });

  it("keeps plain keys whatever character they are", () => {
    expect(readSettings({ activationKey: { key: "ø" } }).activationKey).toEqual({ key: "ø" });
  });
});
