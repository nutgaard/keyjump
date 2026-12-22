import { isOpenInNewTabMessage } from "@/src/messages/open-in-new-tab";
import { loadSettings, watchSettings } from "@/src/settings/storage";
import { onToolbarClick, updateAllBadges, updateBadge } from "@/src/excluded-sites/toolbar";

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((message, sender) => {
    if (!isOpenInNewTabMessage(message)) return;
    const tab = sender.tab;
    // Placed right after the current tab; settings are read per message so changes apply at once.
    void loadSettings().then((settings) =>
      browser.tabs.create({
        url: message.url,
        index: tab ? tab.index + 1 : undefined,
        openerTabId: tab?.id,
        windowId: tab?.windowId,
        active: settings.newTabActive,
      }),
    );
  });

  // Excluded sites: the toolbar icon toggles the current site, and its badge shows whether the site is excluded.
  browser.action.setBadgeBackgroundColor({ color: "#6e6e73" });
  browser.action.onClicked.addListener((tab) => void onToolbarClick(tab));
  // Playwright can't click the toolbar icon, so E2E tests call the handler through this.
  (globalThis as { keyjumpToolbarClick?: typeof onToolbarClick }).keyjumpToolbarClick = onToolbarClick;
  // Badges are per tab, so switching tabs shows the right one; they need updating when a tab
  // navigates and when the list changes.
  browser.tabs.onUpdated.addListener((_id, change, tab) => {
    if (change.url !== undefined || change.status !== undefined) void loadSettings().then((s) => updateBadge(tab, s));
  });
  browser.tabs.onActivated.addListener(({ tabId }) => {
    void Promise.all([browser.tabs.get(tabId), loadSettings()]).then(([tab, s]) => updateBadge(tab, s));
  });
  watchSettings((settings) => void updateAllBadges(settings));
});
