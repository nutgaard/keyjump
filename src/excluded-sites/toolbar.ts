import type { Browser } from "wxt/browser";
import { loadSettings, saveSettings } from "@/src/settings/storage";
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
export async function onToolbarClick(tab: Tab): Promise<void> {
  const site = siteOf(tab);
  if (!site) return;
  const settings = await loadSettings();
  await saveSettings({ excludedSites: toggleExcludedSite(settings.excludedSites, site) });
}

/** Shows on `tab`'s toolbar icon whether its site is excluded. */
export async function updateBadge(tab: Tab, settings: Settings): Promise<void> {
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
export async function updateAllBadges(settings: Settings): Promise<void> {
  const tabs = await browser.tabs.query({});
  await Promise.all(tabs.map((tab) => updateBadge(tab, settings).catch(() => {})));
}
