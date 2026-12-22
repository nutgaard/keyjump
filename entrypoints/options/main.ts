import type { KeyCombo } from "@/src/hint-mode/state-machine";
import { comboFromKeyEvent, currentPlatform, formatCombo } from "@/src/settings/key-combo";
import { normaliseSite } from "@/src/excluded-sites/matcher";
import { defaultSettings, type Settings } from "@/src/settings/settings";
import { saveSettings, watchSettings } from "@/src/settings/storage";

/**
 * The page is driven by data attributes, so a new setting needs only markup:
 * - `data-setting="<field>"` on a checkbox binds a boolean field; on a `<select>`, a string field.
 * - `data-key-setting="<field>"` on a button makes it a recorder for a key combination field.
 */

type KeyField = "activationKey" | "newTabActivationKey";
type ValueField = { [F in keyof Settings]: Settings[F] extends boolean | string ? F : never }[keyof Settings];

const platform = currentPlatform();
const note = document.getElementById("key-note")!;
const defaultNote = note.textContent ?? "";
let current: Settings = defaultSettings;
let recording: HTMLButtonElement | undefined;

const valueInputs = [...document.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-setting]")];
const keyButtons = [...document.querySelectorAll<HTMLButtonElement>("[data-key-setting]")];

function render(settings: Settings) {
  current = settings;
  for (const input of valueInputs) {
    const value = settings[input.dataset.setting as ValueField];
    if (input instanceof HTMLInputElement && input.type === "checkbox") input.checked = Boolean(value);
    else input.value = String(value);
  }
  for (const button of keyButtons) {
    if (button !== recording) button.textContent = formatCombo(settings[keyField(button)], platform);
  }
}

const keyField = (button: HTMLButtonElement) => button.dataset.keySetting as KeyField;
const sameCombo = (a: KeyCombo, b: KeyCombo) => formatCombo(a, platform) === formatCombo(b, platform);

for (const input of valueInputs) {
  input.addEventListener("change", () => {
    const value = input instanceof HTMLInputElement && input.type === "checkbox" ? input.checked : input.value;
    void saveSettings({ [input.dataset.setting as ValueField]: value });
  });
}

function stopRecording(message = defaultNote) {
  const button = recording;
  recording = undefined;
  note.textContent = message;
  if (button) {
    button.removeAttribute("aria-pressed");
    render(current);
  }
}

for (const button of keyButtons) {
  button.addEventListener("click", () => {
    if (recording === button) return stopRecording();
    stopRecording();
    recording = button;
    button.setAttribute("aria-pressed", "true");
    button.textContent = "Press a key…";
    note.textContent = "Press the combination you want. Escape cancels.";
  });

  button.addEventListener("keydown", (event) => {
    if (recording !== button) return;
    // Tab is not recordable: it moves focus as usual, which cancels recording.
    if (event.key === "Tab") return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === "Escape" && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) {
      return stopRecording();
    }
    const combo = comboFromKeyEvent(event);
    if (!combo) return; // A lone modifier: wait for the key it goes with.

    const field = keyField(button);
    const other = keyButtons.find((b) => b !== button);
    if (other && sameCombo(combo, current[keyField(other)])) {
      return stopRecording(`${formatCombo(combo, platform)} is already used by the other Activation key.`);
    }
    current = { ...current, [field]: combo };
    stopRecording();
    void saveSettings({ [field]: combo });
  });

  // Space clicks a button on keyup, which would start recording again right after recording Space.
  button.addEventListener("keyup", (event) => {
    if (event.key === " ") event.preventDefault();
  });

  button.addEventListener("blur", () => {
    if (recording === button) stopRecording();
  });
}

// Excluded sites: a list with a Remove button per site, and a field to add one.
const sitesList = document.getElementById("excluded-sites") as HTMLUListElement;
const sitesEmpty = document.getElementById("excluded-empty")!;
const addSiteForm = document.getElementById("add-site") as HTMLFormElement;
const addSiteInput = document.getElementById("add-site-input") as HTMLInputElement;
const sitesNote = document.getElementById("excluded-note")!;
const defaultSitesNote = sitesNote.textContent ?? "";

function renderExcludedSites(sites: string[]) {
  sitesList.hidden = sites.length === 0;
  sitesEmpty.hidden = sites.length > 0;
  sitesList.replaceChildren(
    ...sites.map((site) => {
      const item = document.createElement("li");
      item.className = "row";
      const name = document.createElement("span");
      name.className = "site";
      name.textContent = site;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "button";
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", `Remove ${site}`);
      remove.addEventListener("click", () => {
        sitesNote.textContent = defaultSitesNote;
        void saveSettings({ excludedSites: current.excludedSites.filter((s) => s !== site) });
      });
      item.append(name, remove);
      return item;
    }),
  );
}

addSiteForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const input = addSiteInput.value.trim();
  if (input === "") return;
  const site = normaliseSite(input);
  if (!site) {
    sitesNote.textContent = `“${input}” is not a hostname.`;
    return;
  }
  addSiteInput.value = "";
  sitesNote.textContent = defaultSitesNote;
  if (!current.excludedSites.includes(site)) {
    void saveSettings({ excludedSites: [...current.excludedSites, site] });
  }
});

function renderAll(settings: Settings) {
  render(settings);
  renderExcludedSites(settings.excludedSites);
}

renderAll(defaultSettings);
watchSettings(renderAll);
