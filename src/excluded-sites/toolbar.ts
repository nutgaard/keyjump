import type { Browser } from "wxt/browser";
import { loadSettings, saveSettings, watchSettings } from "@/src/settings/storage";
import type { Settings } from "@/src/settings/settings";
import { isExcluded, toggleExcludedSite } from "./matcher";

type Tab = Browser.tabs.Tab;

/** The hostname of an http(s) tab; undefined for other pages (new tab page, chrome://, files), where keyjump doesn't run. */
function siteOf(tab: Tab): string | undefined {
  if (!tab.url) return undefined;
  try {
    const url = new URL(tab.url);
    return url.protocol === "http:" || url.protocol === "https:" ? url.hostname : undefined;
  } catch {
    return undefined;
  }
}

/** The toolbar icon's click: toggles the tab's hostname as an Excluded site. */
async function onToolbarClick(tab: Tab): Promise<void> {
  const site = siteOf(tab);
  if (!site) return;
  const settings = await loadSettings();
  await saveSettings({ excludedSites: toggleExcludedSite(settings.excludedSites, site) });
}

/** Shows on `tab`'s toolbar icon whether its site is excluded. */
async function updateBadge(tab: Tab, settings: Settings): Promise<void> {
  if (tab.id === undefined) return;
  const site = siteOf(tab);
  const excluded = site !== undefined && isExcluded(site, settings.excludedSites);
  await Promise.all([
    browser.action.setBadgeText({ tabId: tab.id, text: excluded ? "OFF" : "" }),
    browser.action.setTitle({
      tabId: tab.id,
      title: !site
        ? "keyjump"
        : excluded
          ? `keyjump is off on ${site}. Click to turn it on.`
          : `keyjump: click to turn it off on ${site}.`,
    }),
  ]);
}

/** Updates the badge of every open tab. */
async function updateAllBadges(settings: Settings): Promise<void> {
  const tabs = await browser.tabs.query({});
  await Promise.all(tabs.map((tab) => updateBadge(tab, settings).catch(() => {})));
}

/**
 * Wires the toolbar icon for Excluded sites: a click toggles the current site, and the badge shows
 * whether the site is excluded.
 */
export function installToolbar(): void {
  browser.action.setBadgeBackgroundColor({ color: "#6e6e73" });
  browser.action.onClicked.addListener((tab) => void onToolbarClick(tab));
  if (import.meta.env.MODE === "e2e") {
    // Playwright can't click the toolbar icon, so E2E tests call the handler through this. E2E builds only.
    (globalThis as { keyjumpToolbarClick?: typeof onToolbarClick }).keyjumpToolbarClick = onToolbarClick;
  }
  // Badges are per tab, so switching tabs shows the right one; they need updating when a tab
  // navigates and when the list changes.
  browser.tabs.onUpdated.addListener((_id, change, tab) => {
    if (change.url !== undefined || change.status !== undefined) void loadSettings().then((s) => updateBadge(tab, s));
  });
  browser.tabs.onActivated.addListener(({ tabId }) => {
    void Promise.all([browser.tabs.get(tabId), loadSettings()]).then(([tab, s]) => updateBadge(tab, s));
  });
  watchSettings((settings) => void updateAllBadges(settings));
}
